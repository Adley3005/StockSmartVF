import { describe, it, expect } from 'vitest';
import { cleanName, cleanPersonName, firstName, initialsOf, normalizeMethods, isValidProfile } from './profile';
import { starterData, typicalCatalog } from '../data/starters';
import { countChanges, SyncedData } from '../data/cloudSync';

describe('perfil de la bodega (registro)', () => {
  it('limpia nombres y saca el primer nombre e iniciales', () => {
    expect(cleanName('  rosa   quispe ')).toBe('Rosa quispe');
    expect(firstName('Rosa María Quispe')).toBe('Rosa');
    expect(initialsOf('Rosa Quispe')).toBe('RQ');
    expect(initialsOf('Don Pepe')).toBe('DP');
    expect(cleanPersonName('  rosa   QUISPE ')).toBe('Rosa Quispe');
    expect(cleanPersonName('maría de la cruz')).toBe('María de la Cruz');
  });

  it('efectivo siempre está y va primero', () => {
    expect(normalizeMethods(['Fiado', 'Yape'])).toEqual(['Efectivo', 'Yape', 'Fiado']);
    expect(normalizeMethods([])).toEqual(['Efectivo']);
  });

  it('un perfil sin nombre no es válido', () => {
    expect(isValidProfile({ ownerName: ' ', bodegaName: 'Bodega', paymentMethods: [] })).toBe(false);
    expect(isValidProfile({ ownerName: 'Rosa', bodegaName: 'Bodega Rosita', paymentMethods: ['Efectivo'], createdAt: '' })).toBe(true);
  });
});

describe('cómo empieza una bodega nueva', () => {
  it('"productos típicos" trae el catálogo sin stock, sin ventas ni vecinos', () => {
    const d = starterData('tipicos');
    expect(d.products.length).toBe(48);
    expect(d.products.every((p) => p.stock === 0 && (p.lots ?? []).length === 0)).toBe(true);
    expect(d.sales).toHaveLength(0);
    expect(d.customers).toHaveLength(0);
    expect(d.ticketCounter).toBe(0);
  });

  it('"desde cero" no trae nada y "datos de prueba" trae la demo', () => {
    expect(starterData('vacio').products).toHaveLength(0);
    const demo = starterData('demo');
    expect(demo.customers.length).toBeGreaterThan(0);
    expect(demo.sales.length).toBeGreaterThan(0);
  });

  it('el catálogo típico no modifica los datos de la demo', () => {
    typicalCatalog();
    expect(starterData('demo').products.some((p) => p.stock > 0)).toBe(true);
  });
});

describe('sincronización del perfil', () => {
  it('cambiar el nombre de la bodega cuenta como un cambio a guardar', () => {
    const base: SyncedData = {
      products: [], customers: [], sales: [], stockAdjustments: [], ticketCounter: 0,
      profile: { ownerName: 'Rosa', bodegaName: 'Bodega Rosita', paymentMethods: ['Efectivo'], createdAt: 'x' }
    };
    expect(countChanges(base, base)).toBe(0);
    expect(countChanges(base, { ...base, profile: { ...base.profile!, bodegaName: 'Minimarket Rosa' } })).toBe(1);
  });
});
