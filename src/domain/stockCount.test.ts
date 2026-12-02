/**
 * Conteo rápido, recordatorio y corrección "Sí tengo, corregir".
 * Caja negra (límites de días y de conteo) y caja blanca (cada rama).
 */
import { describe, it, expect } from 'vitest';
import { Product, SaleTransaction } from '../types';
import { withLots, adjustToCount } from './inventory';
import {
  COUNT_REMINDER_DAYS,
  checkQuickFix,
  daysSinceCount,
  needsExpiryForCount,
  quickCountProducts,
  shouldRemindCount
} from './stockCount';
import { addDays } from '../utils/helpers';

const TODAY = '2026-12-02';

const mk = (id: string, stock: number, overrides: Partial<Product> = {}): Product =>
  withLots(
    {
      id,
      name: id,
      category: 'Abarrotes',
      price: 2,
      cost: 1,
      stock: 0,
      minStock: 5,
      unit: 'bolsa',
      expiryDate: '2027-01-01',
      barcode: '',
      lots: [],
      ...overrides
    },
    stock > 0 ? [{ id: `${id}-l`, quantity: stock, expiryDate: '2027-01-01', receivedAt: '2026-11-01' }] : []
  );

const sale = (productId: string, quantity: number, day: string, status: SaleTransaction['status'] = 'COMPLETED'): SaleTransaction => ({
  id: `s-${productId}-${day}`,
  ticketNumber: 'TK-1',
  timestamp: `${day}T17:00:00.000Z`, // mediodía en Lima
  items: [{ productId, name: productId, unit: 'bolsa', price: 2, quantity }],
  total: 2 * quantity,
  paymentMethod: 'Efectivo',
  status,
  deducted: { [productId]: quantity }
});

describe('quickCountProducts', () => {
  const agotado = mk('agotado', 0);
  const bajo = mk('bajo', 2);
  const ok = mk('ok', 20);
  const estrella = mk('estrella', 30, { category: 'Bebidas' });
  const products = [ok, estrella, bajo, agotado];

  it('incluye agotados y por reponer; deja fuera los que están bien y no se venden', () => {
    const ids = quickCountProducts(products, [], TODAY).map((p) => p.id);
    expect(ids).toEqual(['agotado', 'bajo']);
  });

  it('suma lo más vendido de los últimos 7 días (hoy y hasta hace 6 días)', () => {
    const ids = quickCountProducts(products, [sale('estrella', 5, addDays(TODAY, -6))], TODAY).map((p) => p.id);
    expect(ids).toContain('estrella');
  });

  it('límite: una venta de hace 7 días ya no cuenta, ni una anulada', () => {
    expect(quickCountProducts(products, [sale('estrella', 5, addDays(TODAY, -7))], TODAY).map((p) => p.id)).not.toContain('estrella');
    expect(quickCountProducts(products, [sale('estrella', 5, TODAY, 'ANULADO')], TODAY).map((p) => p.id)).not.toContain('estrella');
  });

  it('sin repetidos (bajo y además muy vendido) y ordenado por pasillo y nombre', () => {
    const list = quickCountProducts(products, [sale('bajo', 3, TODAY), sale('estrella', 1, TODAY)], TODAY);
    expect(list.map((p) => p.id)).toEqual(['agotado', 'bajo', 'estrella']);
  });

  it('respeta el tope de más vendidos', () => {
    const many = Array.from({ length: 5 }, (_, i) => mk(`v${i}`, 50));
    const sales = many.map((p, i) => sale(p.id, i + 1, TODAY));
    expect(quickCountProducts(many, sales, TODAY, 2).map((p) => p.id)).toEqual(['v3', 'v4']);
  });
});

describe('Recordatorio de conteo — valores límite', () => {
  it('nunca se contó → recuerda', () => {
    expect(daysSinceCount(null, TODAY)).toBeNull();
    expect(shouldRemindCount(null, TODAY)).toBe(true);
    expect(shouldRemindCount('basura', TODAY)).toBe(true);
  });
  it.each([
    [0, false],
    [1, false],
    [COUNT_REMINDER_DAYS - 1, false],
    [COUNT_REMINDER_DAYS, true],
    [COUNT_REMINDER_DAYS + 1, true]
  ])('contado hace %i días → recuerda: %s', (days, remind) => {
    const last = addDays(TODAY, -days);
    expect(daysSinceCount(last, TODAY)).toBe(days);
    expect(shouldRemindCount(last, TODAY)).toBe(remind);
  });
  it('una fecha futura (reloj mal puesto) cuenta como 0 días', () => {
    expect(daysSinceCount(addDays(TODAY, 3), TODAY)).toBe(0);
  });
});

describe('needsExpiryForCount', () => {
  it('pide fecha solo si suben unidades y no hay lotes', () => {
    expect(needsExpiryForCount(mk('a', 0), 3)).toBe(true);
    expect(needsExpiryForCount(mk('a', 0), 0)).toBe(false);
    expect(needsExpiryForCount(mk('b', 2), 5)).toBe(false); // se suma al lote que ya existe
    expect(needsExpiryForCount(mk('b', 2), 1)).toBe(false); // baja: no hace falta
  });
});

describe('checkQuickFix ("Sí tengo, corregir")', () => {
  const agotado = mk('agotado', 0);
  const conLote = mk('conLote', 2);

  it('agotado que sí hay: exige fecha real y no pasada', () => {
    expect(checkQuickFix(agotado, 4, '', TODAY).ok).toBe(false);
    expect(checkQuickFix(agotado, 4, addDays(TODAY, -1), TODAY).ok).toBe(false);
    expect(checkQuickFix(agotado, 4, '2027-02-30', TODAY).ok).toBe(false);
    expect(checkQuickFix(agotado, 4, TODAY, TODAY)).toEqual({ ok: true, value: { count: 4, expiryDate: TODAY } });
  });
  it('con lote existente no pide fecha', () => {
    expect(checkQuickFix(conLote, 6, '', TODAY)).toEqual({ ok: true, value: { count: 6 } });
  });
  it.each([[-1], [2.5], [NaN], [10000], ['']])('rechaza el conteo %s', (n) => {
    expect(checkQuickFix(conLote, n, '', TODAY).ok).toBe(false);
  });
  it('límites del conteo: 0 y 9999 son válidos', () => {
    expect(checkQuickFix(conLote, 0, '', TODAY).ok).toBe(true);
    expect(checkQuickFix(conLote, 9999, '', TODAY).ok).toBe(true);
  });
});

describe('adjustToCount con fecha para el lote nuevo', () => {
  it('un agotado que sí había crea un lote con la fecha indicada (no la vieja del producto)', () => {
    const agotado = mk('agotado', 0, { expiryDate: '2026-10-01' });
    const r = adjustToCount(agotado, 4, 'nuevo', TODAY, '2027-03-15');
    expect(r.stock).toBe(4);
    expect(r.lots).toEqual([{ id: 'nuevo', quantity: 4, expiryDate: '2027-03-15', receivedAt: TODAY }]);
    expect(r.expiryDate).toBe('2027-03-15');
  });
  it('sin fecha usa la del producto (comportamiento anterior)', () => {
    expect(adjustToCount(mk('a', 0), 2, 'n', TODAY).lots![0].expiryDate).toBe('2027-01-01');
  });
});
