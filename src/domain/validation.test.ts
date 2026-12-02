/**
 * Pruebas de CAJA NEGRA de las validaciones de entrada.
 * Se prueban solo entradas y salidas, sin mirar el código:
 * - Análisis de valores límite: mínimo−1, mínimo, mínimo+1, máximo−1, máximo, máximo+1.
 * - Clases de equivalencia: válidos, negativos, decimales, vacío, texto, NaN, Infinity.
 */
import { describe, it, expect } from 'vitest';
import {
  LIMITS,
  parseUnits,
  parseMoney,
  isValidISODate,
  checkLotExpiry,
  checkReceive,
  checkMerma,
  checkNewProduct,
  checkProductEdit
} from './validation';
import { withLots } from './inventory';
import { Product } from '../types';

const TODAY = '2026-12-01';

const prod = (stock: number, overrides: Partial<Product> = {}): Product =>
  withLots(
    {
      id: 'fideo',
      name: 'Fideos Don Vittorio 500 g',
      category: 'Abarrotes',
      price: 3.5,
      cost: 2.8,
      stock: 0,
      minStock: 5,
      unit: 'paquete',
      expiryDate: '2027-06-01',
      barcode: '7750243000017',
      lots: [],
      ...overrides
    },
    stock > 0 ? [{ id: 'l1', quantity: stock, expiryDate: '2027-06-01', receivedAt: TODAY }] : []
  );

describe('parseUnits — valores límite (mínimo 1, máximo 9999)', () => {
  it.each([
    [0, false],
    [1, true],
    [2, true],
    [LIMITS.maxUnits - 1, true],
    [LIMITS.maxUnits, true],
    [LIMITS.maxUnits + 1, false]
  ])('cantidad %s → válida: %s', (value, ok) => {
    expect(parseUnits(value, 1).ok).toBe(ok);
  });

  it('con mínimo 0 acepta 0 y rechaza −1', () => {
    expect(parseUnits(0, 0)).toEqual({ ok: true, value: 0 });
    expect(parseUnits(-1, 0).ok).toBe(false);
  });
});

describe('parseUnits — clases de equivalencia inválidas', () => {
  it.each([
    ['decimal', 2.5],
    ['negativo', -3],
    ['NaN', NaN],
    ['Infinity', Infinity],
    ['-Infinity', -Infinity],
    ['texto vacío', ''],
    ['solo espacios', '   '],
    ['letras', 'cinco'],
    ['mezcla', '5abc'],
    ['notación científica', '1e3'],
    ['null', null],
    ['undefined', undefined],
    ['objeto', {}]
  ])('rechaza %s', (_name, value) => {
    const r = parseUnits(value, 1);
    expect(r.ok).toBe(false);
    expect(r.error).toBeTruthy();
  });

  it('acepta texto numérico con espacios ("  12 ")', () => {
    expect(parseUnits('  12 ', 1)).toEqual({ ok: true, value: 12 });
  });

  it('el mensaje dice qué está mal', () => {
    expect(parseUnits(2.5, 1).error).toMatch(/entero/);
    expect(parseUnits(0, 1).error).toMatch(/al menos 1/);
    expect(parseUnits(10000, 1).error).toMatch(/9999/);
  });
});

describe('parseMoney — valores límite (S/ 0.01 a S/ 9999.99)', () => {
  it.each([
    [0, false],
    [0.01, true],
    [0.02, true],
    [9999.98, true],
    [9999.99, true],
    [10000, false]
  ])('precio %s → válido: %s', (value, ok) => {
    expect(parseMoney(value, true).ok).toBe(ok);
  });

  it('el costo puede ser 0, pero no negativo', () => {
    expect(parseMoney(0, false)).toEqual({ ok: true, value: 0 });
    expect(parseMoney(-0.01, false).ok).toBe(false);
  });

  it('acepta coma decimal peruana ("3,50") y redondea a céntimos', () => {
    expect(parseMoney('3,50', true)).toEqual({ ok: true, value: 3.5 });
    expect(parseMoney(0.1 + 0.2, true)).toEqual({ ok: true, value: 0.3 });
  });

  it.each([[1.999], [0.001], [NaN], [Infinity], ['abc'], ['']])('rechaza %s', (value) => {
    expect(parseMoney(value, true).ok).toBe(false);
  });
});

describe('Fechas', () => {
  it.each([
    ['2026-12-01', true],
    ['2028-02-29', true], // año bisiesto
    ['2027-02-29', false], // no bisiesto
    ['2026-02-30', false],
    ['2026-13-01', false],
    ['2026-00-10', false],
    ['01/12/2026', false],
    ['', false],
    ['2026-1-1', false]
  ])('isValidISODate(%s) = %s', (value, ok) => {
    expect(isValidISODate(value)).toBe(ok);
  });

  it('vencimiento del lote: ayer no, hoy sí, mañana sí', () => {
    expect(checkLotExpiry('2026-11-30', TODAY).ok).toBe(false);
    expect(checkLotExpiry('2026-12-01', TODAY).ok).toBe(true);
    expect(checkLotExpiry('2026-12-02', TODAY).ok).toBe(true);
    expect(checkLotExpiry('', TODAY).ok).toBe(false);
  });
});

describe('Recibir mercadería', () => {
  it('acepta de 1 a 9999 unidades con fecha válida', () => {
    expect(checkReceive(1, '2027-01-01', TODAY).ok).toBe(true);
    expect(checkReceive(9999, '2027-01-01', TODAY).ok).toBe(true);
  });
  it.each([[0], [-5], [10000], [2.5], [NaN]])('rechaza %s unidades', (q) => {
    expect(checkReceive(q, '2027-01-01', TODAY).ok).toBe(false);
  });
  it('rechaza mercadería ya vencida o sin fecha', () => {
    expect(checkReceive(10, '2026-11-01', TODAY).ok).toBe(false);
    expect(checkReceive(10, '', TODAY).ok).toBe(false);
  });
});

describe('Merma — de 1 al stock', () => {
  const p = prod(3);
  it.each([
    [0, false],
    [1, true],
    [2, true],
    [3, true],
    [4, false],
    [2.5, false],
    [NaN, false]
  ])('retirar %s de 3 → válido: %s', (q, ok) => {
    expect(checkMerma(p, q).ok).toBe(ok);
  });
  it('sin stock no se puede retirar nada', () => {
    expect(checkMerma(prod(0), 1).ok).toBe(false);
  });
});

describe('Producto nuevo', () => {
  const base = {
    name: 'Arroz Costeño 1 kg',
    price: '4.50',
    cost: '3.80',
    minStock: '5',
    barcode: '',
    initialStock: '10',
    expiryDate: '2027-05-01'
  };
  const existing = [prod(3)];

  it('acepta un producto correcto y limpia los valores', () => {
    const r = checkNewProduct({ ...base, name: '  Arroz   Costeño 1 kg ' }, existing, TODAY);
    expect(r).toEqual({
      ok: true,
      value: { name: 'Arroz Costeño 1 kg', price: 4.5, cost: 3.8, minStock: 5, barcode: '', initialStock: 10, expiryDate: '2027-05-01' }
    });
  });

  it.each([
    ['sin nombre', { name: '   ' }],
    ['nombre de 81 letras', { name: 'a'.repeat(81) }],
    ['precio 0', { price: '0' }],
    ['precio negativo', { price: '-1' }],
    ['precio con 3 decimales', { price: '4.505' }],
    ['precio mayor al tope', { price: '10000' }],
    ['costo negativo', { cost: '-1' }],
    ['mínimo decimal', { minStock: '2.5' }],
    ['stock inicial negativo', { initialStock: '-1' }],
    ['stock inicial mayor al tope', { initialStock: '10000' }],
    ['stock sin fecha', { expiryDate: '' }],
    ['fecha pasada', { expiryDate: '2026-11-30' }],
    ['fecha imposible', { expiryDate: '2027-02-30' }],
    ['código con letras', { barcode: 'ABC123' }],
    ['código muy corto', { barcode: '12345' }],
    ['nombre repetido (sin importar mayúsculas)', { name: 'FIDEOS DON VITTORIO 500 G' }],
    ['código repetido', { barcode: '7750243000017' }]
  ])('rechaza: %s', (_name, change) => {
    expect(checkNewProduct({ ...base, ...change }, existing, TODAY).ok).toBe(false);
  });

  it('sin stock inicial no exige fecha; costo vacío cuenta como 0', () => {
    const r = checkNewProduct({ ...base, initialStock: '', expiryDate: '', cost: '' }, existing, TODAY);
    expect(r.ok).toBe(true);
    expect(r.value).toMatchObject({ initialStock: 0, cost: 0, expiryDate: '' });
  });
});

describe('Editar producto', () => {
  it('acepta precio > 0, costo ≥ 0 y mínimo entero ≥ 0', () => {
    expect(checkProductEdit({ price: 3.5, cost: 0, minStock: 0 }).ok).toBe(true);
  });
  it.each([
    [{ price: 0, cost: 1, minStock: 1 }],
    [{ price: NaN, cost: 1, minStock: 1 }],
    [{ price: 3, cost: -1, minStock: 1 }],
    [{ price: 3, cost: 1, minStock: -1 }],
    [{ price: 3, cost: 1, minStock: 1.5 }]
  ])('rechaza %j', (data) => {
    expect(checkProductEdit(data).ok).toBe(false);
  });
});

describe('Producto nuevo sin stock y con fecha mal escrita', () => {
  it('rechaza la fecha imposible aunque no tenga stock', () => {
    const r = checkNewProduct(
      { name: 'Sal', price: 1, cost: 0, minStock: 0, barcode: '', initialStock: 0, expiryDate: '2027-02-30' },
      [],
      TODAY
    );
    expect(r.error).toMatch(/no es válida/);
  });
});
