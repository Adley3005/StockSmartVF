import { describe, it, expect } from 'vitest';
import { Product, CustomerFiado, CartItem } from '../types';
import { deductStockFefo, restoreStockToLots, takeFromLotsFefo, addLot, adjustToCount, withLots } from './inventory';
import { applyAbono, addFiadoPurchase, removeFiadoPurchase } from './fiados';
import { round2 } from './money';
import { planDeduction, toSaleItems, cartTotalOf, completedSalesOn, topSellers, formatTicket } from './sales';
import { migrate } from '../data/storage';
import { toLimaDateISO, limaTimeToISO } from '../utils/helpers';

const TODAY = '2026-11-28';

const product = (overrides: Partial<Product> = {}): Product =>
  withLots(
    {
      id: 'p1',
      name: 'Leche',
      category: 'Lácteos',
      price: 4.3,
      cost: 3.6,
      stock: 0,
      minStock: 4,
      unit: 'lata',
      expiryDate: '2027-01-01',
      barcode: '1',
      lots: [],
      ...overrides
    },
    overrides.lots ?? [
      { id: 'tarde', quantity: 5, expiryDate: '2027-03-01', receivedAt: '2026-11-01' },
      { id: 'pronto', quantity: 2, expiryDate: '2026-12-01', receivedAt: '2026-10-01' }
    ]
  );

const customer = (overrides: Partial<CustomerFiado> = {}): CustomerFiado => ({
  id: 'c1',
  name: 'Doña Carmen',
  reference: 'Casa azul',
  phone: '987654321',
  balance: 50,
  creditLimit: 100,
  movements: [],
  ...overrides
});

describe('inventario (FEFO y lotes)', () => {
  it('el stock es la suma de los lotes y el vencimiento es el más próximo', () => {
    const p = product();
    expect(p.stock).toBe(7);
    expect(p.expiryDate).toBe('2026-12-01');
  });

  it('vende primero del lote que vence antes', () => {
    expect(takeFromLotsFefo(product(), 3).map((l) => [l.id, l.quantity])).toEqual([
      ['pronto', 2],
      ['tarde', 1]
    ]);
    const after = deductStockFefo(product(), 3);
    expect(after.stock).toBe(4);
    expect(after.lots!.map((l) => l.id)).toEqual(['tarde']);
    expect(after.expiryDate).toBe('2027-03-01');
  });

  it('nunca deja stock negativo', () => {
    expect(deductStockFefo(product(), 99).stock).toBe(0);
  });

  it('deshacer devuelve cada unidad a su lote, aunque el lote se hubiera borrado', () => {
    const p = product();
    const taken = takeFromLotsFefo(p, 3);
    const undone = restoreStockToLots(deductStockFefo(p, 3), 3, taken, TODAY);
    const q = Object.fromEntries(undone.lots!.map((l) => [l.id, l.quantity]));
    expect(q).toEqual({ tarde: 5, pronto: 2 });
    expect(undone.expiryDate).toBe('2026-12-01');
  });

  it('recibir mercadería crea un lote nuevo sin tocar los existentes', () => {
    const p = addLot(product(), { id: 'nuevo', quantity: 12, expiryDate: '2027-06-01', receivedAt: TODAY });
    expect(p.stock).toBe(19);
    expect(p.lots!.find((l) => l.id === 'pronto')!.expiryDate).toBe('2026-12-01');
  });

  it('el conteo con menos unidades descuenta con FEFO y mantiene stock = suma de lotes', () => {
    const p = adjustToCount(product(), 4, 'x', TODAY);
    expect(p.stock).toBe(4);
    expect(p.lots!.reduce((n, l) => n + l.quantity, 0)).toBe(4);
    expect(p.lots!.map((l) => l.id)).toEqual(['tarde']);
  });

  it('el conteo con más unidades suma al lote más nuevo', () => {
    const p = adjustToCount(product(), 10, 'x', TODAY);
    expect(p.stock).toBe(10);
    expect(p.lots!.find((l) => l.id === 'tarde')!.quantity).toBe(8);
  });

  it('el conteo de un producto sin lotes crea un lote', () => {
    const p = adjustToCount(product({ lots: [] }), 3, 'nuevo', TODAY);
    expect(p.stock).toBe(3);
    expect(p.lots).toHaveLength(1);
  });

  it('las funciones no modifican el producto original', () => {
    const p = product();
    deductStockFefo(p, 3);
    adjustToCount(p, 1, 'x', TODAY);
    expect(p.lots!.map((l) => l.quantity)).toEqual([5, 2]);
  });
});

describe('fiados', () => {
  it('un abono parcial baja el saldo y queda en la libreta', () => {
    const r = applyAbono(customer(), 20, 'Yape', 'm1', TODAY);
    expect(r.customer.balance).toBe(30);
    expect(r.changeDue).toBe(0);
    expect(r.customer.movements[0]).toMatchObject({ amount: -20, method: 'Yape', date: TODAY });
  });

  it('si entrega más de lo que debe, el saldo queda en 0 y se devuelve el vuelto', () => {
    const r = applyAbono(customer({ balance: 35.5 }), 50, 'Efectivo', 'm1', TODAY);
    expect(r.customer.balance).toBe(0);
    expect(r.changeDue).toBe(14.5);
    expect(r.applied).toBe(35.5);
  });

  it('compra fiada y deshacerla dejan todo como estaba', () => {
    const c = addFiadoPurchase(customer(), 12.9, 'Compra', 'TK-0007', 'm1', TODAY);
    expect(c.balance).toBe(62.9);
    const back = removeFiadoPurchase(c, 12.9, 'TK-0007');
    expect(back.balance).toBe(50);
    expect(back.movements).toHaveLength(0);
  });
});

describe('ventas', () => {
  const cart: CartItem[] = [
    { product: product(), quantity: 3 },
    { product: product({ id: 'p2', name: 'Pan', price: 0.1, lots: [{ id: 'l', quantity: 1, expiryDate: '2026-12-10', receivedAt: TODAY }] }), quantity: 3 }
  ];

  it('el total se redondea a céntimos', () => {
    expect(round2(0.1 + 0.2)).toBe(0.3);
    expect(cartTotalOf(cart)).toBe(13.2);
  });

  it('se descuenta lo que hay, no lo que se pidió', () => {
    const products = cart.map((c) => c.product);
    const plan = planDeduction(cart, products);
    expect(plan.deducted).toEqual({ p1: 3, p2: 1 });
  });

  it('la venta guarda una foto liviana de cada producto', () => {
    expect(toSaleItems(cart)[0]).toEqual({ productId: 'p1', name: 'Leche', unit: 'lata', price: 4.3, quantity: 3 });
  });

  it('una venta de las 8 p. m. en Lima cuenta para ese día (aunque en UTC ya sea mañana)', () => {
    const ts = limaTimeToISO(TODAY, 20, 0);
    expect(ts.startsWith('2026-11-29')).toBe(true);
    expect(toLimaDateISO(ts)).toBe(TODAY);
    const sales = [
      { id: 's', ticketNumber: 'TK-0001', timestamp: ts, items: toSaleItems(cart), total: 1, paymentMethod: 'Yape' as const, status: 'COMPLETED' as const, deducted: {} },
      { id: 'a', ticketNumber: 'TK-0002', timestamp: ts, items: [], total: 9, paymentMethod: 'Yape' as const, status: 'ANULADO' as const, deducted: {} }
    ];
    expect(completedSalesOn(sales, TODAY)).toHaveLength(1);
    expect(topSellers(sales)[0]).toMatchObject({ productId: 'p1', unitsSold: 3, totalSalesSol: 12.9 });
  });

  it('los tickets son correlativos con 4 dígitos', () => {
    expect(formatTicket(7)).toBe('TK-0007');
  });
});

describe('migración de datos guardados', () => {
  it('convierte ventas antiguas (producto completo) a la forma liviana y quita campos viejos', () => {
    const p = product();
    const data = migrate({
      products: [p],
      customers: [],
      sales: [{ id: 's', ticketNumber: 'TK-0001', timestamp: 'x', items: [{ product: p, quantity: 2 }], total: 8.6, synced: true }],
      ticketCounter: 100
    })!;
    expect(data.schema).toBe(3);
    expect(data.sales[0].items[0]).toEqual({ productId: 'p1', name: 'Leche', unit: 'lata', price: 4.3, quantity: 2 });
    expect('synced' in data.sales[0]).toBe(false);
    expect(data.ticketCounter).toBe(100);
  });

  it('rechaza datos que no tienen la forma esperada', () => {
    expect(migrate({ foo: 1 })).toBeNull();
  });
});

describe('migrate: códigos viejos de la demo guardados en el equipo', () => {
  it('pasan a EAN-13 al cargar, igual que en la bodega 3D', () => {
    const data = migrate({ products: [{ id: 'p', name: 'Arroz', barcode: '775012300001', lots: [] }], customers: [] });
    expect(data!.products[0].barcode).toBe('7750123000014');
  });
});
