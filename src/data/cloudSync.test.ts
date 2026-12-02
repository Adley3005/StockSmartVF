import { describe, it, expect } from 'vitest';
import { diffById, stableStringify, countChanges, SyncedData } from './cloudSync';

describe('sincronización: qué escribir en la nube', () => {
  const a = { id: 'a', name: 'Arroz', price: 4.8 };
  const b = { id: 'b', name: 'Leche', price: 4.3 };

  it('sin cambios no escribe nada', () => {
    expect(diffById([a, b], [a, b])).toEqual({ upserts: [], deletes: [] });
  });

  it('detecta altas, cambios y bajas', () => {
    const c = { id: 'c', name: 'Pan', price: 3 };
    const d = diffById([a, b], [{ ...a, price: 5 }, c]);
    expect(d.upserts.map((x) => x.id)).toEqual(['a', 'c']);
    expect(d.deletes).toEqual(['b']);
  });

  it('el orden de los campos no cuenta como cambio (Firestore no lo conserva)', () => {
    const reordered = { price: 4.8, name: 'Arroz', id: 'a' };
    expect(stableStringify(reordered)).toBe(stableStringify(a));
    expect(diffById([a], [reordered]).upserts).toHaveLength(0);
  });

  it('un campo sin valor (undefined) equivale a que no esté', () => {
    expect(stableStringify({ id: 'x', customerId: undefined })).toBe(stableStringify({ id: 'x' }));
  });

  it('cuenta también el cambio del contador de tickets', () => {
    const base: SyncedData = { products: [a as never], customers: [], sales: [], stockAdjustments: [], ticketCounter: 5 };
    expect(countChanges(base, base)).toBe(0);
    expect(countChanges(base, { ...base, ticketCounter: 6 })).toBe(1);
  });
});

describe('corrección de códigos viejos de la demo en la nube', () => {
  it('se reescriben solo los productos con código viejo, y una sola vez', async () => {
    const { INITIAL_PRODUCTS } = await import('./mockData');
    const { upgradeLegacyBarcodes } = await import('../domain/barcode');
    // Cuenta creada antes: 48 productos con 12 dígitos, más uno propio con un código real
    const own = { ...INITIAL_PRODUCTS[0], id: 'propio', barcode: '036000291452' };
    const cloud: SyncedData = {
      products: [...INITIAL_PRODUCTS.map((p) => ({ ...p, barcode: p.barcode.slice(0, 12) })), own],
      customers: [],
      sales: [],
      stockAdjustments: [],
      ticketCounter: 3
    };
    const fixed: SyncedData = { ...cloud, products: upgradeLegacyBarcodes(cloud.products) };
    expect(countChanges(cloud, fixed)).toBe(48); // el producto propio no se toca
    // Cuando la nube devuelve los datos ya corregidos, no queda nada por escribir
    expect(countChanges(fixed, { ...fixed, products: upgradeLegacyBarcodes(fixed.products) })).toBe(0);
  });
});
