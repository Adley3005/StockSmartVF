import { CartItem, CustomerFiado, PaymentMethod, Product } from '../types';
import { round2 } from './money';
import { sameBarcode } from './barcode';

/**
 * Validación de valores que escribe la persona (cantidades, precios, fechas)
 * y de la canasta antes de cobrar. Funciones puras: se prueban en validation.test.ts.
 *
 * Regla general: un valor inválido se RECHAZA con un mensaje claro; nunca se
 * "arregla" en silencio a algo que la persona no escribió.
 */

/** Topes de cordura. Una bodega no recibe 10 000 unidades de un producto ni vende algo a más de S/ 9 999.99. */
export const LIMITS = {
  maxUnits: 9999,
  maxPrice: 9999.99
} as const;

/** Resultado de una validación: ok o un mensaje para mostrar. */
export type Check<T> = { ok: true; value: T; error?: undefined } | { ok: false; error: string; value?: undefined };

const fail = (error: string): { ok: false; error: string; value?: undefined } => ({ ok: false, error });

/** Convierte lo escrito (número o texto) a número. Vacío, NaN o Infinity → null. */
function toNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') {
    const t = value.trim().replace(',', '.');
    if (t === '' || !/^[+-]?\d*\.?\d+$/.test(t)) return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/**
 * Unidades enteras entre `min` y `LIMITS.maxUnits`.
 * Rechaza decimales (no se vende media lata), negativos, vacío y texto.
 */
export function parseUnits(value: unknown, min = 0, label = 'La cantidad'): Check<number> {
  const n = toNumber(value);
  if (n === null) return fail(`${label} debe ser un número.`);
  if (!Number.isInteger(n)) return fail(`${label} debe ser un número entero, sin decimales.`);
  if (n < min) return fail(min === 1 ? `${label} debe ser al menos 1.` : `${label} no puede ser negativa.`);
  if (n > LIMITS.maxUnits) return fail(`${label} no puede pasar de ${LIMITS.maxUnits}.`);
  return { ok: true, value: n };
}

/**
 * Soles con hasta 2 decimales, entre 0 (o más de 0 si `positive`) y `LIMITS.maxPrice`.
 * Más de 2 decimales se rechaza (S/ 1.999 no existe).
 */
export function parseMoney(value: unknown, positive = false, label = 'El precio'): Check<number> {
  const n = toNumber(value);
  if (n === null) return fail(`${label} debe ser un número.`);
  if (n < 0) return fail(`${label} no puede ser negativo.`);
  if (positive && n === 0) return fail(`${label} debe ser mayor que 0.`);
  if (Math.abs(round2(n) - n) > 1e-9) return fail(`${label} solo puede tener 2 decimales (céntimos).`);
  if (n > LIMITS.maxPrice) return fail(`${label} no puede pasar de S/ ${LIMITS.maxPrice}.`);
  return { ok: true, value: round2(n) };
}

/** Fecha real con formato YYYY-MM-DD (rechaza 2026-02-30). */
export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Fecha de vencimiento de un lote que entra: obligatoria, real y no pasada. */
export function checkLotExpiry(expiryDate: string, today: string): Check<string> {
  if (!expiryDate) return fail('Indica la fecha de vencimiento del lote nuevo.');
  if (!isValidISODate(expiryDate)) return fail('La fecha de vencimiento no es válida.');
  if (expiryDate < today) return fail('Esa fecha ya pasó: no recibas mercadería vencida.');
  return { ok: true, value: expiryDate };
}

/** Recibir mercadería: de 1 a LIMITS.maxUnits unidades y vencimiento válido. */
export function checkReceive(quantity: unknown, expiryDate: string, today: string): Check<{ quantity: number; expiryDate: string }> {
  const q = parseUnits(quantity, 1, 'La cantidad recibida');
  if (!q.ok) return fail(q.error);
  const e = checkLotExpiry(expiryDate, today);
  if (!e.ok) return fail(e.error);
  return { ok: true, value: { quantity: q.value, expiryDate: e.value } };
}

/** Merma: de 1 hasta el stock que hay (no se retira lo que no existe). */
export function checkMerma(product: Product, quantity: unknown): Check<number> {
  if (product.stock <= 0) return fail('No hay unidades para retirar.');
  const q = parseUnits(quantity, 1, 'La cantidad a retirar');
  if (!q.ok) return fail(q.error);
  if (q.value > product.stock) return fail(`Solo hay ${product.stock}; no puedes retirar ${q.value}.`);
  return { ok: true, value: q.value };
}

// ---------------------------------------------------------------- Canasta

/** Cuántas unidades se pueden vender de un producto: su stock entero, nunca negativo. */
export const maxSellable = (product: Product): number => Math.max(0, Math.floor(product.stock));

/**
 * Cuántas unidades MÁS se pueden poner en la canasta: el stock menos lo que ya está.
 * Así, escanear dos veces el mismo producto tampoco pasa el stock.
 */
export function remainingToAdd(product: Product, cart: CartItem[]): number {
  const inCart = cart.filter((i) => i.product.id === product.id).reduce((n, i) => n + i.quantity, 0);
  return Math.max(0, maxSellable(product) - inCart);
}

/** Lleva una cantidad escrita al rango [1, máximo]. Si no se puede agregar nada, 0. */
export function clampAddQuantity(wanted: number, max: number): number {
  if (max <= 0) return 0;
  if (!Number.isFinite(wanted)) return 1;
  return Math.min(max, Math.max(1, Math.floor(wanted)));
}

/** Resultado de cambiar una línea de la canasta. `capped` = se pidió más de lo que hay. */
export interface CartChange {
  cart: CartItem[];
  capped: boolean;
  /** Unidades que quedaron en la canasta para ese producto. */
  quantity: number;
}

/**
 * Deja `quantity` unidades del producto en la canasta, sin pasar del stock.
 * 0 o menos quita la línea. Un valor no entero o no numérico no cambia nada.
 */
export function setCartLine(cart: CartItem[], product: Product, quantity: number): CartChange {
  const current = cart.find((i) => i.product.id === product.id)?.quantity ?? 0;
  if (!Number.isFinite(quantity) || !Number.isInteger(quantity)) return { cart, capped: false, quantity: current };
  if (quantity <= 0) return { cart: cart.filter((i) => i.product.id !== product.id), capped: false, quantity: 0 };

  const max = maxSellable(product);
  const capped = quantity > max;
  const q = Math.min(quantity, max);
  if (q <= 0) return { cart: cart.filter((i) => i.product.id !== product.id), capped, quantity: 0 };

  const exists = cart.some((i) => i.product.id === product.id);
  const next = exists
    ? cart.map((i) => (i.product.id === product.id ? { product, quantity: q } : i))
    : [...cart, { product, quantity: q }];
  return { cart: next, capped, quantity: q };
}

/** Suma `add` unidades a la línea del producto, sin pasar del stock. */
export function addToCartLine(cart: CartItem[], product: Product, add = 1): CartChange {
  const current = cart.find((i) => i.product.id === product.id)?.quantity ?? 0;
  if (!Number.isInteger(add) || add <= 0) return { cart, capped: false, quantity: current };
  return setCartLine(cart, product, current + add);
}

/**
 * Pone en cada línea el producto vigente (precio y stock actuales) y quita
 * las líneas cuyo producto ya no existe. No cambia cantidades.
 */
export function refreshCart(cart: CartItem[], products: Product[]): CartItem[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const next: CartItem[] = [];
  const index = new Map<string, number>();
  for (const item of cart) {
    const p = byId.get(item.product.id);
    if (!p) continue;
    const at = index.get(p.id);
    if (at !== undefined) {
      // Un producto repetido en dos líneas se junta en una sola
      next[at] = { product: p, quantity: next[at].quantity + item.quantity };
      continue;
    }
    index.set(p.id, next.length);
    next.push(p === item.product ? item : { product: p, quantity: item.quantity });
  }
  return next;
}

/** Un problema de la canasta frente al stock vigente. */
export interface CartProblem {
  productId: string;
  name: string;
  kind: 'missing' | 'invalid-quantity' | 'not-enough-stock' | 'invalid-price';
  requested: number;
  available: number;
}

/** Revisa que cada línea se pueda vender con el stock y precio vigentes. */
export function findCartProblems(cart: CartItem[], products: Product[]): CartProblem[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const problems: CartProblem[] = [];
  const seen = new Map<string, number>();
  for (const item of cart) seen.set(item.product.id, (seen.get(item.product.id) ?? 0) + item.quantity);

  for (const [productId, requested] of seen) {
    const p = byId.get(productId);
    const name = p?.name ?? cart.find((i) => i.product.id === productId)!.product.name;
    if (!p) {
      problems.push({ productId, name, kind: 'missing', requested, available: 0 });
    } else if (!Number.isInteger(requested) || requested <= 0) {
      problems.push({ productId, name, kind: 'invalid-quantity', requested, available: maxSellable(p) });
    } else if (requested > maxSellable(p)) {
      problems.push({ productId, name, kind: 'not-enough-stock', requested, available: maxSellable(p) });
    } else if (!Number.isFinite(p.price) || p.price <= 0) {
      problems.push({ productId, name, kind: 'invalid-price', requested, available: maxSellable(p) });
    }
  }
  return problems;
}

/** Mensaje corto para el primer problema de la canasta. */
export function describeCartProblem(p: CartProblem): string {
  switch (p.kind) {
    case 'missing':
      return `"${p.name}" ya no está en tus productos. Quítalo de la canasta.`;
    case 'invalid-quantity':
      return `La cantidad de "${p.name}" no es válida.`;
    case 'invalid-price':
      return `"${p.name}" no tiene precio. Corrígelo en Productos antes de venderlo.`;
    case 'not-enough-stock':
      return p.available === 0
        ? `"${p.name}" está agotado. Quítalo de la canasta.`
        : `Solo ${p.available === 1 ? 'queda 1' : `quedan ${p.available}`} de "${p.name}" y pusiste ${p.requested}.`;
  }
}

/** Datos del cobro que hay que revisar antes de registrar la venta. */
export interface PaymentInput {
  method: PaymentMethod;
  total: number;
  amountPaid?: number;
  customerId?: string;
  accepted: PaymentMethod[];
  customers: CustomerFiado[];
}

/** Revisa el medio de pago, el monto recibido y el vecino del fiado. */
export function checkPayment(input: PaymentInput): Check<{ amountPaid: number; change: number }> {
  const { method, total, amountPaid, customerId, accepted, customers } = input;
  if (!accepted.includes(method)) return fail(`No tienes activado el pago con ${method}.`);
  if (!Number.isFinite(total) || total <= 0) return fail('El total de la venta debe ser mayor que 0.');

  if (method === 'Fiado') {
    if (!customerId || !customers.some((c) => c.id === customerId)) return fail('Elige a qué vecino se le anota.');
    return { ok: true, value: { amountPaid: total, change: 0 } };
  }

  if (method === 'Efectivo') {
    if (amountPaid === undefined) return { ok: true, value: { amountPaid: total, change: 0 } };
    const paid = parseMoney(amountPaid, false, 'El monto recibido');
    if (!paid.ok) return fail(paid.error);
    if (paid.value < total) return fail('El monto recibido es menor que el total.');
    return { ok: true, value: { amountPaid: paid.value, change: round2(paid.value - total) } };
  }

  // Yape y Plin: se cobra exacto
  return { ok: true, value: { amountPaid: total, change: 0 } };
}

// ---------------------------------------------------------------- Productos

export interface ProductInput {
  name: string;
  price: unknown;
  cost: unknown;
  minStock: unknown;
  barcode: string;
  initialStock: unknown;
  expiryDate: string;
}

export interface CleanProductInput {
  name: string;
  price: number;
  cost: number;
  minStock: number;
  barcode: string;
  initialStock: number;
  expiryDate: string;
}

/** Valida un producto nuevo frente a los existentes (nombre y código únicos). */
export function checkNewProduct(data: ProductInput, products: Product[], today: string): Check<CleanProductInput> {
  const name = data.name.trim().replace(/\s+/g, ' ');
  const barcode = data.barcode.trim();
  if (!name) return fail('Escribe el nombre del producto.');
  if (name.length > 80) return fail('El nombre es muy largo (máximo 80 letras).');

  const price = parseMoney(data.price, true, 'El precio de venta');
  if (!price.ok) return fail(price.error);
  const cost = parseMoney(data.cost === '' || data.cost === undefined ? 0 : data.cost, false, 'El costo');
  if (!cost.ok) return fail(cost.error);
  const minStock = parseUnits(data.minStock, 0, 'El mínimo para reponer');
  if (!minStock.ok) return fail(minStock.error);
  const initialStock = parseUnits(data.initialStock === '' || data.initialStock === undefined ? 0 : data.initialStock, 0, 'El stock inicial');
  if (!initialStock.ok) return fail(initialStock.error);

  let expiryDate = data.expiryDate;
  if (initialStock.value > 0) {
    if (!expiryDate) return fail('Si entra con stock, indica la fecha de vencimiento.');
    const e = checkLotExpiry(expiryDate, today);
    if (!e.ok) return fail(e.error);
  } else if (expiryDate && !isValidISODate(expiryDate)) {
    return fail('La fecha de vencimiento no es válida.');
  } else if (!expiryDate) {
    expiryDate = '';
  }

  if (barcode && !/^\d{6,14}$/.test(barcode)) return fail('El código de barras debe tener de 6 a 14 números.');
  if (products.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
    return fail(`Ya existe "${name}". Búscalo en la lista.`);
  }
  if (barcode && products.some((p) => sameBarcode(p.barcode, barcode))) return fail('Ese código de barras ya es de otro producto.');

  return {
    ok: true,
    value: { name, price: price.value, cost: cost.value, minStock: minStock.value, barcode, initialStock: initialStock.value, expiryDate }
  };
}

/** Valida la edición de precio, costo y mínimo de un producto. */
export function checkProductEdit(data: { price: unknown; cost: unknown; minStock: unknown }): Check<{ price: number; cost: number; minStock: number }> {
  const price = parseMoney(data.price, true, 'El precio de venta');
  if (!price.ok) return fail(price.error);
  const cost = parseMoney(data.cost, false, 'El costo');
  if (!cost.ok) return fail(cost.error);
  const minStock = parseUnits(data.minStock, 0, 'El mínimo para reponer');
  if (!minStock.ok) return fail(minStock.error);
  return { ok: true, value: { price: price.value, cost: cost.value, minStock: minStock.value } };
}
