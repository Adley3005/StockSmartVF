import { CartItem, CustomerFiado, Lot, PaymentMethod, Product, SaleItem, SaleTransaction } from '../types';
import { toLimaDateISO } from '../utils/helpers';
import { round2 } from './money';
import { takeFromLotsFefo } from './inventory';
import { Check, checkPayment, describeCartProblem, findCartProblems, refreshCart } from './validation';

/** Número de ticket correlativo: 7 → "TK-0007". Nunca se reutiliza un número. */
export const formatTicket = (n: number): string => `TK-${n.toString().padStart(4, '0')}`;

/** Foto liviana de lo que se vendió (nombre y precio de ese momento). */
export function toSaleItems(cart: CartItem[]): SaleItem[] {
  return cart.map(({ product, quantity }) => ({
    productId: product.id,
    name: product.name,
    unit: product.unit,
    price: product.price,
    quantity
  }));
}

export const cartTotalOf = (cart: CartItem[]): number =>
  round2(cart.reduce((sum, i) => sum + i.product.price * i.quantity, 0));

/**
 * Cuánto se descuenta de verdad de cada producto (nunca más de lo que hay)
 * y de qué lotes sale, usando el stock vigente en `products`.
 */
export function planDeduction(
  cart: CartItem[],
  products: Product[]
): { deducted: Record<string, number>; deductedLots: Record<string, Lot[]> } {
  const deducted: Record<string, number> = {};
  const deductedLots: Record<string, Lot[]> = {};
  for (const item of cart) {
    const current = products.find((p) => p.id === item.product.id);
    if (!current) continue;
    const units = Math.max(0, Math.min(current.stock, item.quantity));
    deducted[current.id] = units;
    deductedLots[current.id] = takeFromLotsFefo(current, units);
  }
  return { deducted, deductedLots };
}

/** Ventas cobradas (no anuladas) de un día en Lima. */
export const completedSalesOn = (sales: SaleTransaction[], dayISO: string): SaleTransaction[] =>
  sales.filter((s) => s.status === 'COMPLETED' && toLimaDateISO(s.timestamp) === dayISO);

/** Lo más vendido de un conjunto de ventas, por unidades. */
export function topSellers(
  sales: SaleTransaction[],
  limit = 5
): { productId: string; name: string; unit: SaleItem['unit']; unitsSold: number; totalSalesSol: number }[] {
  const map = new Map<string, { productId: string; name: string; unit: SaleItem['unit']; unitsSold: number; totalSalesSol: number }>();
  for (const s of sales) {
    for (const it of s.items) {
      const cur = map.get(it.productId) ?? { productId: it.productId, name: it.name, unit: it.unit, unitsSold: 0, totalSalesSol: 0 };
      cur.unitsSold += it.quantity;
      cur.totalSalesSol = round2(cur.totalSalesSol + it.quantity * it.price);
      map.set(it.productId, cur);
    }
  }
  return [...map.values()].sort((a, b) => b.unitsSold - a.unitsSold).slice(0, limit);
}

export interface BuildSaleInput {
  cart: CartItem[];
  products: Product[];
  customers: CustomerFiado[];
  acceptedMethods: PaymentMethod[];
  paymentMethod: PaymentMethod;
  amountPaid?: number;
  customerId?: string;
  ticketNumber: string;
  saleId: string;
  timestamp: string;
}

/**
 * Arma la venta con el stock y los precios VIGENTES, o la rechaza.
 * Nunca registra una venta que cobre unidades que no se descuentan:
 * si una línea pide más de lo que hay, la venta no se hace.
 */
export function buildSale(input: BuildSaleInput): Check<SaleTransaction> {
  if (input.cart.length === 0) return { ok: false, error: 'La canasta está vacía.' };
  // Un producto borrado mientras estaba en la canasta
  const gone = input.cart.find((i) => !input.products.some((p) => p.id === i.product.id));
  if (gone) {
    return { ok: false, error: describeCartProblem({ productId: gone.product.id, name: gone.product.name, kind: 'missing', requested: gone.quantity, available: 0 }) };
  }
  // Precios y stock vigentes; líneas repetidas juntas
  const cart = refreshCart(input.cart, input.products);

  const problems = findCartProblems(cart, input.products);
  if (problems.length > 0) return { ok: false, error: describeCartProblem(problems[0]) };

  const total = cartTotalOf(cart);
  const payment = checkPayment({
    method: input.paymentMethod,
    total,
    amountPaid: input.amountPaid,
    customerId: input.customerId,
    accepted: input.acceptedMethods,
    customers: input.customers
  });
  if (!payment.ok) return { ok: false, error: payment.error };

  const { deducted, deductedLots } = planDeduction(cart, input.products);
  return {
    ok: true,
    value: {
      id: input.saleId,
      ticketNumber: input.ticketNumber,
      timestamp: input.timestamp,
      items: toSaleItems(cart),
      total,
      paymentMethod: input.paymentMethod,
      amountPaid: payment.value.amountPaid,
      change: payment.value.change,
      ...(input.paymentMethod === 'Fiado' ? { customerId: input.customerId } : {}),
      status: 'COMPLETED',
      deducted,
      deductedLots
    }
  };
}
