/**
 * Integridad de ventas e inventario.
 * - Regresión del error reportado: se podían vender 5 fideos con stock 3.
 * - CAJA BLANCA: un caso por cada rama de setCartLine, addToCartLine, refreshCart,
 *   findCartProblems, checkPayment, buildSale y de las guardas de inventario.
 * - Simulación: cientos de operaciones al azar (semilla fija) y se revisan
 *   las invariantes del negocio después de cada una.
 */
import { describe, it, expect } from 'vitest';
import { CartItem, CustomerFiado, PaymentMethod, Product, SaleTransaction } from '../types';
import { withLots, deductStockFefo, restoreStockToLots, addLot, adjustToCount, takeFromLotsFefo } from './inventory';
import { buildSale, BuildSaleInput, cartTotalOf, planDeduction } from './sales';
import {
  addToCartLine,
  setCartLine,
  refreshCart,
  findCartProblems,
  describeCartProblem,
  checkPayment,
  maxSellable,
  checkMerma,
  parseUnits,
  remainingToAdd,
  clampAddQuantity
} from './validation';
import { round2 } from './money';

const TODAY = '2026-12-01';
const ALL_METHODS: PaymentMethod[] = ['Efectivo', 'Yape', 'Plin', 'Fiado'];

const mk = (id: string, lots: { id: string; q: number; exp: string }[], overrides: Partial<Product> = {}): Product =>
  withLots(
    {
      id,
      name: id,
      category: 'Abarrotes',
      price: 3.5,
      cost: 2.8,
      stock: 0,
      minStock: 5,
      unit: 'paquete',
      expiryDate: '',
      barcode: '',
      lots: [],
      ...overrides
    },
    lots.map((l) => ({ id: l.id, quantity: l.q, expiryDate: l.exp, receivedAt: '2026-11-01' }))
  );

const fideos = mk('fideos', [{ id: 'f1', q: 3, exp: '2027-03-01' }], { name: 'Fideos', price: 3.5 });
const leche = mk('leche', [
  { id: 'tarde', q: 5, exp: '2027-03-01' },
  { id: 'pronto', q: 2, exp: '2026-12-15' }
], { name: 'Leche', price: 4.3 });
const vecina: CustomerFiado = {
  id: 'c1', name: 'Doña Carmen', reference: '', phone: '987654321', balance: 0, creditLimit: 100,
  lastPurchaseDate: TODAY, movements: []
} as unknown as CustomerFiado;

const saleInput = (cart: CartItem[], products: Product[], over: Partial<BuildSaleInput> = {}): BuildSaleInput => ({
  cart,
  products,
  customers: [vecina],
  acceptedMethods: ALL_METHODS,
  paymentMethod: 'Efectivo',
  ticketNumber: 'TK-0001',
  saleId: 'sale-1',
  timestamp: '2026-12-01T15:00:00.000Z',
  ...over
});

// ------------------------------------------------------------------ Regresión

describe('Regresión: 5 fideos con stock 3', () => {
  it('la canasta no pasa de 3 aunque se pidan 5', () => {
    const r = setCartLine([], fideos, 5);
    expect(r.capped).toBe(true);
    expect(r.quantity).toBe(3);
    expect(r.cart).toEqual([{ product: fideos, quantity: 3 }]);
  });

  it('tocar "+" 5 veces deja 3 en la canasta', () => {
    let cart: CartItem[] = [];
    const capped: boolean[] = [];
    for (let i = 0; i < 5; i++) {
      const r = addToCartLine(cart, fideos, 1);
      cart = r.cart;
      capped.push(r.capped);
    }
    expect(cart[0].quantity).toBe(3);
    expect(capped).toEqual([false, false, false, true, true]);
  });

  it('si igual llega una canasta con 5, la venta se rechaza y no cobra nada', () => {
    const r = buildSale(saleInput([{ product: fideos, quantity: 5 }], [fideos]));
    expect(r.ok).toBe(false);
    expect(r.error).toBe('Solo quedan 3 de "Fideos" y pusiste 5.');
  });

  it('antes se cobraban 5 y se descontaban 3 (planDeduction recorta): buildSale ya no lo permite', () => {
    // planDeduction sigue sin dejar stock negativo…
    expect(planDeduction([{ product: fideos, quantity: 5 }], [fideos]).deducted).toEqual({ fideos: 3 });
    // …pero toda venta aceptada cobra exactamente lo que descuenta
    const ok = buildSale(saleInput([{ product: fideos, quantity: 3 }], [fideos]));
    expect(ok.ok).toBe(true);
    expect(ok.value!.items[0].quantity).toBe(ok.value!.deducted.fideos);
    expect(ok.value!.total).toBe(10.5);
  });
});

// ------------------------------------------------------------------ Caja blanca: canasta

describe('setCartLine (caja blanca)', () => {
  const cart: CartItem[] = [{ product: fideos, quantity: 2 }];

  it('rama: cantidad no entera o NaN → no cambia nada', () => {
    expect(setCartLine(cart, fideos, 1.5)).toEqual({ cart, capped: false, quantity: 2 });
    expect(setCartLine(cart, fideos, NaN)).toEqual({ cart, capped: false, quantity: 2 });
    expect(setCartLine(cart, fideos, Infinity)).toEqual({ cart, capped: false, quantity: 2 });
  });
  it('rama: 0 o negativo → quita la línea', () => {
    expect(setCartLine(cart, fideos, 0).cart).toEqual([]);
    expect(setCartLine(cart, fideos, -4).cart).toEqual([]);
  });
  it('rama: producto agotado → no entra y avisa', () => {
    const agotado = mk('x', []);
    expect(setCartLine([], agotado, 1)).toEqual({ cart: [], capped: true, quantity: 0 });
  });
  it('rama: línea existente se reemplaza (no se duplica)', () => {
    const r = setCartLine(cart, fideos, 1);
    expect(r.cart).toEqual([{ product: fideos, quantity: 1 }]);
  });
  it('rama: línea nueva se agrega al final', () => {
    const r = setCartLine(cart, leche, 2);
    expect(r.cart.map((i) => i.product.id)).toEqual(['fideos', 'leche']);
  });
  it('límite: exactamente el stock entra sin aviso; stock+1 avisa', () => {
    expect(setCartLine([], fideos, 3).capped).toBe(false);
    expect(setCartLine([], fideos, 4).capped).toBe(true);
  });
});

describe('addToCartLine (caja blanca)', () => {
  it('rama: sumar 0, negativo o decimal no cambia nada', () => {
    const cart: CartItem[] = [{ product: fideos, quantity: 1 }];
    for (const add of [0, -1, 0.5, NaN]) expect(addToCartLine(cart, fideos, add).cart).toBe(cart);
  });
  it('rama: suma a la cantidad que ya había', () => {
    expect(addToCartLine([{ product: fideos, quantity: 1 }], fideos, 2).quantity).toBe(3);
  });
});

describe('maxSellable', () => {
  it('nunca es negativo ni decimal', () => {
    expect(maxSellable({ ...fideos, stock: -2 })).toBe(0);
    expect(maxSellable({ ...fideos, stock: 2.7 })).toBe(2);
  });
});

describe('refreshCart (caja blanca)', () => {
  it('rama: usa el precio y stock vigentes', () => {
    const nuevoPrecio = { ...fideos, price: 4 };
    const r = refreshCart([{ product: fideos, quantity: 2 }], [nuevoPrecio]);
    expect(r[0].product.price).toBe(4);
  });
  it('rama: mismo objeto → misma línea (no re-render innecesario)', () => {
    const line = { product: fideos, quantity: 2 };
    expect(refreshCart([line], [fideos])[0]).toBe(line);
  });
  it('rama: producto repetido en dos líneas → una sola línea con la suma', () => {
    const r = refreshCart([{ product: fideos, quantity: 1 }, { product: leche, quantity: 1 }, { product: fideos, quantity: 2 }], [fideos, leche]);
    expect(r).toEqual([{ product: fideos, quantity: 3 }, { product: leche, quantity: 1 }]);
  });
  it('rama: producto eliminado → sale de la canasta', () => {
    expect(refreshCart([{ product: fideos, quantity: 2 }], [leche])).toEqual([]);
  });
});

describe('findCartProblems (caja blanca, una rama por tipo)', () => {
  it('missing', () => {
    expect(findCartProblems([{ product: fideos, quantity: 1 }], [])[0].kind).toBe('missing');
  });
  it('invalid-quantity', () => {
    expect(findCartProblems([{ product: fideos, quantity: 0 }], [fideos])[0].kind).toBe('invalid-quantity');
    expect(findCartProblems([{ product: fideos, quantity: 1.5 }], [fideos])[0].kind).toBe('invalid-quantity');
  });
  it('not-enough-stock (también si el producto se repite en dos líneas)', () => {
    expect(findCartProblems([{ product: fideos, quantity: 4 }], [fideos])[0].kind).toBe('not-enough-stock');
    const dup = [{ product: fideos, quantity: 2 }, { product: fideos, quantity: 2 }];
    expect(findCartProblems(dup, [fideos])[0]).toMatchObject({ kind: 'not-enough-stock', requested: 4, available: 3 });
  });
  it('invalid-price', () => {
    const gratis = { ...fideos, price: 0 };
    expect(findCartProblems([{ product: gratis, quantity: 1 }], [gratis])[0].kind).toBe('invalid-price');
  });
  it('sin problemas → lista vacía', () => {
    expect(findCartProblems([{ product: fideos, quantity: 3 }], [fideos])).toEqual([]);
  });
  it('cada problema tiene un mensaje en español', () => {
    for (const kind of ['missing', 'invalid-quantity', 'invalid-price', 'not-enough-stock'] as const) {
      expect(describeCartProblem({ productId: 'x', name: 'X', kind, requested: 2, available: 1 })).toMatch(/"X"/);
    }
    expect(describeCartProblem({ productId: 'x', name: 'X', kind: 'not-enough-stock', requested: 2, available: 0 })).toMatch(/agotado/);
    expect(describeCartProblem({ productId: 'x', name: 'X', kind: 'not-enough-stock', requested: 2, available: 1 })).toMatch(/^Solo queda 1 de/);
  });
});

// ------------------------------------------------------------------ Caja blanca: pago

describe('checkPayment (caja blanca)', () => {
  const base = { total: 10.5, accepted: ALL_METHODS, customers: [vecina] };
  it('rama: medio de pago no activado', () => {
    expect(checkPayment({ ...base, method: 'Yape', accepted: ['Efectivo'] }).ok).toBe(false);
  });
  it('rama: total 0, negativo o NaN', () => {
    for (const total of [0, -1, NaN]) expect(checkPayment({ ...base, total, method: 'Efectivo' }).ok).toBe(false);
  });
  it('rama: fiado sin vecino o con vecino inexistente', () => {
    expect(checkPayment({ ...base, method: 'Fiado' }).ok).toBe(false);
    expect(checkPayment({ ...base, method: 'Fiado', customerId: 'nadie' }).ok).toBe(false);
  });
  it('rama: fiado con vecino → se anota el total, sin vuelto', () => {
    expect(checkPayment({ ...base, method: 'Fiado', customerId: 'c1' })).toEqual({ ok: true, value: { amountPaid: 10.5, change: 0 } });
  });
  it('rama: efectivo sin monto = pagó exacto', () => {
    expect(checkPayment({ ...base, method: 'Efectivo' }).value).toEqual({ amountPaid: 10.5, change: 0 });
  });
  it('límites del efectivo: total−0.01 no, total sí, total+0.01 da 0.01 de vuelto', () => {
    expect(checkPayment({ ...base, method: 'Efectivo', amountPaid: 10.49 }).ok).toBe(false);
    expect(checkPayment({ ...base, method: 'Efectivo', amountPaid: 10.5 }).value).toEqual({ amountPaid: 10.5, change: 0 });
    expect(checkPayment({ ...base, method: 'Efectivo', amountPaid: 10.51 }).value).toEqual({ amountPaid: 10.51, change: 0.01 });
  });
  it('rama: efectivo con monto inválido', () => {
    for (const amountPaid of [NaN, -5, 20.001]) {
      expect(checkPayment({ ...base, method: 'Efectivo', amountPaid }).ok).toBe(false);
    }
  });
  it('vuelto sin errores de coma flotante (S/ 20 por S/ 10.50 → S/ 9.50)', () => {
    expect(checkPayment({ ...base, method: 'Efectivo', amountPaid: 20 }).value!.change).toBe(9.5);
  });
  it('rama: Yape y Plin se cobran exacto', () => {
    expect(checkPayment({ ...base, method: 'Plin', amountPaid: 50 }).value).toEqual({ amountPaid: 10.5, change: 0 });
  });
});

// ------------------------------------------------------------------ Caja blanca: buildSale

describe('buildSale (caja blanca)', () => {
  it('rama: canasta vacía', () => {
    expect(buildSale(saleInput([], [fideos])).error).toMatch(/vacía/);
  });
  it('rama: producto borrado mientras estaba en la canasta', () => {
    const r = buildSale(saleInput([{ product: fideos, quantity: 1 }, { product: leche, quantity: 1 }], [leche]));
    expect(r.error).toMatch(/"Fideos" ya no está/);
  });
  it('rama: stock bajó después de poner en la canasta (merma, conteo)', () => {
    const menos = { ...fideos, ...deductStockFefo(fideos, 2) };
    expect(buildSale(saleInput([{ product: fideos, quantity: 3 }], [menos])).ok).toBe(false);
  });
  it('rama: el pago falla → no hay venta', () => {
    const r = buildSale(saleInput([{ product: fideos, quantity: 1 }], [fideos], { paymentMethod: 'Efectivo', amountPaid: 1 }));
    expect(r.ok).toBe(false);
  });
  it('rama ok: usa el precio VIGENTE, no el de cuando se agregó', () => {
    const subio = { ...fideos, price: 4 };
    const r = buildSale(saleInput([{ product: fideos, quantity: 2 }], [subio]));
    expect(r.value!.total).toBe(8);
    expect(r.value!.items[0].price).toBe(4);
  });
  it('rama ok: FEFO, lotes y cantidades coinciden con lo cobrado', () => {
    const r = buildSale(saleInput([{ product: leche, quantity: 3 }], [leche], { amountPaid: 20 }));
    expect(r.ok).toBe(true);
    const s = r.value!;
    expect(s.deducted).toEqual({ leche: 3 });
    expect(s.deductedLots!.leche).toEqual([
      expect.objectContaining({ id: 'pronto', quantity: 2 }),
      expect.objectContaining({ id: 'tarde', quantity: 1 })
    ]);
    expect(s.total).toBe(12.9);
    expect(s.change).toBe(7.1);
    expect(s.status).toBe('COMPLETED');
    expect(s).not.toHaveProperty('customerId');
  });
  it('rama ok fiado: guarda el vecino', () => {
    const r = buildSale(saleInput([{ product: fideos, quantity: 1 }], [fideos], { paymentMethod: 'Fiado', customerId: 'c1' }));
    expect(r.value!.customerId).toBe('c1');
  });
  it('límite: vender TODO el stock deja el producto en 0 (Agotado), no negativo', () => {
    const r = buildSale(saleInput([{ product: fideos, quantity: 3 }], [fideos]));
    const after = deductStockFefo(fideos, r.value!.deducted.fideos);
    expect(after.stock).toBe(0);
    expect(after.lots).toEqual([]);
  });
});

// ------------------------------------------------------------------ Caja blanca: inventario

describe('Guardas del inventario ante valores inválidos', () => {
  it('deductStockFefo ignora 0, negativos, NaN e Infinity (antes un negativo SUMABA stock)', () => {
    for (const u of [0, -2, NaN, Infinity]) expect(deductStockFefo(leche, u)).toBe(leche);
  });
  it('deductStockFefo nunca baja de 0, con o sin lotes', () => {
    expect(deductStockFefo(leche, 100).stock).toBe(0);
    const sinLotes: Product = { ...leche, lots: [], stock: 2 };
    expect(deductStockFefo(sinLotes, 5).stock).toBe(0);
  });
  it('takeFromLotsFefo con valores inválidos no toma nada', () => {
    expect(takeFromLotsFefo(leche, -1)).toEqual([]);
    expect(takeFromLotsFefo(leche, NaN)).toEqual([]);
  });
  it('addLot ignora lotes con cantidad 0, negativa o NaN', () => {
    for (const q of [0, -3, NaN]) {
      expect(addLot(leche, { id: 'n', quantity: q, expiryDate: '2027-01-01', receivedAt: TODAY })).toBe(leche);
    }
  });
  it('adjustToCount con NaN no toca el producto (antes borraba todos los lotes)', () => {
    expect(adjustToCount(leche, NaN, 'n', TODAY)).toBe(leche);
  });
  it('adjustToCount: conteo negativo cuenta como 0; decimal se redondea hacia abajo', () => {
    expect(adjustToCount(leche, -5, 'n', TODAY).stock).toBe(0);
    expect(adjustToCount(leche, 8.9, 'n', TODAY).stock).toBe(8);
  });
  it('restoreStockToLots ignora unidades inválidas', () => {
    expect(restoreStockToLots(leche, -3, undefined, TODAY)).toBe(leche);
    expect(restoreStockToLots(leche, NaN, undefined, TODAY)).toBe(leche);
  });
});

// ------------------------------------------------------------------ Simulación con invariantes

/** Generador pseudoaleatorio con semilla (mulberry32): la prueba siempre da lo mismo. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Simulación: 2000 operaciones al azar mantienen las invariantes', () => {
  it.each([1, 42, 2026])('semilla %i', (seed) => {
    const rand = rng(seed);
    const int = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));

    let products: Product[] = [
      mk('a', [{ id: 'a1', q: 3, exp: '2027-01-01' }], { price: 3.5 }),
      mk('b', [{ id: 'b1', q: 10, exp: '2026-12-20' }, { id: 'b2', q: 4, exp: '2027-06-01' }], { price: 1.2 }),
      mk('c', [], { price: 0.5 }),
      mk('d', [{ id: 'd1', q: 1, exp: '2027-02-01' }], { price: 12.9 })
    ];
    const sales: SaleTransaction[] = [];
    let ticket = 0;
    let lotSeq = 0;
    // Libro mayor: unidades que entraron y salieron por cada producto
    const initial = Object.fromEntries(products.map((p) => [p.id, p.stock]));
    const inflow: Record<string, number> = Object.fromEntries(products.map((p) => [p.id, 0]));
    const outflow: Record<string, number> = Object.fromEntries(products.map((p) => [p.id, 0]));

    for (let step = 0; step < 2000; step++) {
      const op = int(0, 9);
      const p = products[int(0, products.length - 1)];

      if (op <= 4) {
        // Intento de venta con cantidades que a veces pasan el stock (o son basura)
        let cart: CartItem[] = [];
        for (let k = 0; k < int(1, 3); k++) {
          const q = products[int(0, products.length - 1)];
          const want = [int(1, 6), 0, -1, 2.5][int(0, 3)];
          cart = rand() < 0.5 ? addToCartLine(cart, q, want).cart : [...cart, { product: q, quantity: want }];
        }
        const r = buildSale(saleInput(cart, products, { ticketNumber: `TK-${ticket + 1}`, saleId: `s${step}` }));
        if (r.ok) {
          const s = r.value!;
          // Invariante: se cobra exactamente lo que se descuenta
          for (const it of s.items) expect(s.deducted[it.productId]).toBe(it.quantity);
          expect(s.total).toBe(round2(s.items.reduce((n, it) => n + it.price * it.quantity, 0)));
          ticket++;
          sales.push(s);
          products = products.map((x) => (s.deducted[x.id] ? deductStockFefo(x, s.deducted[x.id]) : x));
          for (const [id, u] of Object.entries(s.deducted)) outflow[id] += u;
        } else {
          // Invariante: si la canasta pedía más de lo que hay, la venta NO se hace
          expect(r.error).toBeTruthy();
        }
      } else if (op === 5 && sales.length > 0) {
        // Deshacer la última venta vigente
        const s = sales[sales.length - 1];
        if (s.status === 'COMPLETED') {
          products = products.map((x) =>
            s.deducted[x.id] ? restoreStockToLots(x, s.deducted[x.id], s.deductedLots?.[x.id], TODAY) : x
          );
          for (const [id, u] of Object.entries(s.deducted)) outflow[id] -= u;
          s.status = 'ANULADO';
        }
      } else if (op === 6) {
        // Recibir (a veces con cantidades inválidas, que no deben entrar)
        const q = [int(1, 20), 0, -4, NaN][int(0, 3)];
        const ok = parseUnits(q, 1).ok;
        const before = p.stock;
        const next = addLot(p, { id: `n${lotSeq++}`, quantity: q, expiryDate: '2027-04-01', receivedAt: TODAY });
        expect(next.stock).toBe(ok ? before + q : before);
        if (ok) inflow[p.id] += q;
        products = products.map((x) => (x.id === p.id ? next : x));
      } else if (op === 7) {
        // Merma validada
        const q = int(-1, 8);
        const check = checkMerma(p, q);
        if (check.ok) {
          products = products.map((x) => (x.id === p.id ? deductStockFefo(x, check.value!) : x));
          outflow[p.id] += check.value!;
        } else {
          expect(q <= 0 || q > p.stock).toBe(true);
        }
      } else if (op === 8) {
        // Conteo físico
        const count = int(0, 15);
        const next = adjustToCount(p, count, `c${lotSeq++}`, TODAY);
        expect(next.stock).toBe(count);
        const diff = count - p.stock;
        if (diff > 0) inflow[p.id] += diff;
        else outflow[p.id] -= diff;
        products = products.map((x) => (x.id === p.id ? next : x));
      }

      // Invariantes de cada producto después de cada paso
      for (const x of products) {
        const lotSum = (x.lots ?? []).reduce((n, l) => n + l.quantity, 0);
        expect(x.stock).toBe(lotSum); // stock = suma de lotes
        expect(x.stock).toBeGreaterThanOrEqual(0); // nunca negativo
        expect(Number.isInteger(x.stock)).toBe(true); // nunca NaN ni decimal
        expect((x.lots ?? []).every((l) => l.quantity > 0)).toBe(true); // sin lotes vacíos
        expect(x.stock).toBe(initial[x.id] + inflow[x.id] - outflow[x.id]); // libro mayor cuadra
      }
    }

    // Tickets correlativos y sin repetir
    const numbers = sales.map((s) => s.ticketNumber);
    expect(new Set(numbers).size).toBe(numbers.length);
    expect(numbers).toEqual(numbers.map((_, i) => `TK-${i + 1}`));
    // Se hicieron ventas y también se rechazaron (la simulación ejercitó ambos caminos)
    expect(sales.length).toBeGreaterThan(50);
  });
});

describe('cartTotalOf — precisión de dinero', () => {
  it('10 × S/ 0.10 = S/ 1.00 exacto; 3 × S/ 1.10 = S/ 3.30', () => {
    const c = mk('c', [{ id: 'c1', q: 10, exp: '2027-01-01' }], { price: 0.1 });
    expect(cartTotalOf([{ product: c, quantity: 10 }])).toBe(1);
    const d = { ...c, price: 1.1 };
    expect(cartTotalOf([{ product: d, quantity: 3 }])).toBe(3.3);
  });
});

describe('Caminos restantes (caja blanca)', () => {
  it('deshacer una venta antigua sin detalle de lotes: vuelve al lote que vence antes', () => {
    const r = restoreStockToLots(leche, 2, undefined, TODAY);
    expect(r.stock).toBe(9);
    expect(r.lots!.find((l) => l.id === 'pronto')!.quantity).toBe(4);
  });
  it('deshacer cuando el producto se quedó sin lotes: crea un lote con su vencimiento', () => {
    const vacio = deductStockFefo(fideos, 3);
    const r = restoreStockToLots({ ...vacio, expiryDate: '2027-03-01' }, 3, undefined, TODAY);
    expect(r.stock).toBe(3);
    expect(r.lots).toEqual([{ id: 'fideos-restored', quantity: 3, expiryDate: '2027-03-01', receivedAt: TODAY }]);
  });
  it('planDeduction ignora un producto que ya no existe', () => {
    expect(planDeduction([{ product: fideos, quantity: 1 }], [leche]).deducted).toEqual({});
  });
});

describe('Escanear y sumar varias unidades (remainingToAdd / clampAddQuantity)', () => {
  it('el tope es el stock menos lo que ya está en la canasta', () => {
    expect(remainingToAdd(fideos, [])).toBe(3);
    expect(remainingToAdd(fideos, [{ product: fideos, quantity: 2 }])).toBe(1);
    expect(remainingToAdd(fideos, [{ product: fideos, quantity: 3 }])).toBe(0);
    expect(remainingToAdd(fideos, [{ product: leche, quantity: 5 }])).toBe(3); // otro producto no cuenta
  });
  it('nunca es negativo (la canasta quedó con más tras bajar el stock)', () => {
    expect(remainingToAdd(fideos, [{ product: fideos, quantity: 5 }])).toBe(0);
    expect(remainingToAdd(mk('x', []), [])).toBe(0);
  });
  it('suma líneas repetidas del mismo producto', () => {
    expect(remainingToAdd(fideos, [{ product: fideos, quantity: 1 }, { product: fideos, quantity: 1 }])).toBe(1);
  });
  it.each([
    [0, 3, 1],
    [1, 3, 1],
    [2, 3, 2],
    [3, 3, 3],
    [4, 3, 3],
    [99, 3, 3],
    [2.7, 3, 2],
    [-5, 3, 1],
    [NaN, 3, 1],
    [5, 0, 0]
  ])('pedir %s con tope %s → %s', (wanted, max, expected) => {
    expect(clampAddQuantity(wanted, max)).toBe(expected);
  });
  it('escanear 2 veces el mismo producto y pedir el máximo cada vez nunca pasa el stock', () => {
    let cart: CartItem[] = [];
    for (let scan = 0; scan < 3; scan++) {
      const q = clampAddQuantity(99, remainingToAdd(fideos, cart));
      if (q > 0) cart = addToCartLine(cart, fideos, q).cart;
    }
    expect(cart).toEqual([{ product: fideos, quantity: 3 }]);
  });
});
