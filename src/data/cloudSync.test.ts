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
