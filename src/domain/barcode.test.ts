import { describe, it, expect } from 'vitest';
import {
  EAN13_TABLES,
  ean13CheckDigit,
  encodeEan13,
  findByBarcode,
  isValidEan13,
  sameBarcode,
  toEan13,
  upgradeLegacyBarcode,
  upgradeLegacyBarcodes
} from './barcode';
import { INITIAL_PRODUCTS } from '../data/mockData';

/** Decodificador independiente (solo para la prueba): 95 módulos → 13 dígitos. */
function decodeEan13(bits: string): string {
  expect(bits).toHaveLength(95);
  expect(bits.slice(0, 3)).toBe('101');
  expect(bits.slice(45, 50)).toBe('01010');
  expect(bits.slice(92)).toBe('101');
  const { L, G, R, PARITY } = EAN13_TABLES;
  let parity = '';
  let digits = '';
  for (let i = 0; i < 6; i++) {
    const chunk = bits.slice(3 + i * 7, 10 + i * 7);
    const l = L.indexOf(chunk);
    const g = G.indexOf(chunk);
    expect(l >= 0 || g >= 0).toBe(true);
    parity += l >= 0 ? 'L' : 'G';
    digits += String(l >= 0 ? l : g);
  }
  for (let i = 0; i < 6; i++) {
    const r = R.indexOf(bits.slice(50 + i * 7, 57 + i * 7));
    expect(r).toBeGreaterThanOrEqual(0);
    digits += String(r);
  }
  return String(PARITY.indexOf(parity)) + digits;
}

describe('Dígito de control EAN-13', () => {
  it.each([
    ['400638133393', 1],
    ['590123412345', 7],
    ['775012300001', 4],
    ['000000000000', 0]
  ])('%s → %i', (first12, check) => {
    expect(ean13CheckDigit(first12)).toBe(check);
  });
  it('rechaza entradas que no son 12 dígitos', () => {
    for (const bad of ['', '12345678901', '1234567890123', '77501230000a']) expect(() => ean13CheckDigit(bad)).toThrow();
  });
});

describe('isValidEan13', () => {
  it('valida longitud y dígito de control', () => {
    expect(isValidEan13('4006381333931')).toBe(true);
    expect(isValidEan13('4006381333932')).toBe(false); // control equivocado
    expect(isValidEan13('400638133393')).toBe(false); // 12 dígitos
    expect(isValidEan13('40063813339311')).toBe(false); // 14 dígitos
    expect(isValidEan13('400638133393a')).toBe(false);
  });
});

describe('encodeEan13 (ida y vuelta)', () => {
  it('cada primer dígito usa su paridad y el código se decodifica igual', () => {
    for (let first = 0; first <= 9; first++) {
      const code = toEan13(`${first}12345678901`);
      expect(decodeEan13(encodeEan13(code))).toBe(code);
    }
  });
  it('los 48 productos de la demo son EAN-13 válidos, distintos y se decodifican igual', () => {
    const codes = INITIAL_PRODUCTS.map((p) => p.barcode);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of codes) {
      expect(isValidEan13(c)).toBe(true);
      expect(decodeEan13(encodeEan13(c))).toBe(c);
    }
  });
  it('no codifica un código inválido', () => {
    expect(() => encodeEan13('4006381333932')).toThrow();
  });
});

describe('sameBarcode / findByBarcode (datos viejos de 12 dígitos)', () => {
  it('el dato viejo coincide con el EAN-13 que lee la cámara', () => {
    expect(sameBarcode('775012300001', '7750123000014')).toBe(true);
    expect(sameBarcode('7750123000014', '775012300001')).toBe(true);
  });
  it('UPC-A (12) coincide con su lectura EAN-13 con 0 adelante', () => {
    expect(sameBarcode('036000291452', '0036000291452')).toBe(true);
  });
  it('ignora espacios y guiones', () => {
    expect(sameBarcode('775 0123 00001 4', '7750123000014')).toBe(true);
  });
  it('una lectura con el dígito de control mal NO coincide', () => {
    expect(sameBarcode('7750123000014', '7750123000015')).toBe(false);
    expect(sameBarcode('775012300001', '7750123000015')).toBe(false);
  });
  it('códigos distintos o vacíos no coinciden', () => {
    expect(sameBarcode('7750123000014', '7750123000021')).toBe(false);
    expect(sameBarcode('', '7750123000014')).toBe(false);
  });
  it('findByBarcode prefiere la coincidencia exacta', () => {
    const items = [{ id: 'viejo', barcode: '775012300001' }, { id: 'nuevo', barcode: '7750123000014' }];
    expect(findByBarcode(items, '7750123000014')!.id).toBe('nuevo');
    expect(findByBarcode([items[0]], '7750123000014')!.id).toBe('viejo');
    expect(findByBarcode(items, '')).toBeUndefined();
    expect(findByBarcode(items, '999')).toBeUndefined();
  });
});

describe('Corrección de los códigos viejos de la demo (los mismos de la bodega 3D)', () => {
  // Así estaban guardados en las cuentas creadas antes: sin dígito de control
  const legacy = INITIAL_PRODUCTS.map((p) => ({ ...p, barcode: p.barcode.slice(0, 12) }));

  it('los 48 códigos viejos quedan idénticos a los de la bodega 3D', () => {
    const fixed = upgradeLegacyBarcodes(legacy);
    expect(fixed.map((p) => p.barcode)).toEqual(INITIAL_PRODUCTS.map((p) => p.barcode));
    expect(fixed.every((p) => isValidEan13(p.barcode))).toBe(true);
  });
  it('no toca códigos de productos reales ni los que ya están bien', () => {
    expect(upgradeLegacyBarcode('036000291452')).toBe('036000291452'); // UPC-A real
    expect(upgradeLegacyBarcode('7750243000017')).toBe('7750243000017'); // ya es EAN-13
    expect(upgradeLegacyBarcode('7750123000014')).toBe('7750123000014'); // demo ya corregida
    expect(upgradeLegacyBarcode('')).toBe('');
    expect(upgradeLegacyBarcode('77501230001')).toBe('77501230001'); // 11 dígitos: no es de la serie
  });
  it('sin nada que corregir devuelve la misma lista (no genera escrituras)', () => {
    expect(upgradeLegacyBarcodes(INITIAL_PRODUCTS)).toBe(INITIAL_PRODUCTS);
  });
  it('es idempotente: corregir dos veces da lo mismo', () => {
    const once = upgradeLegacyBarcodes(legacy);
    expect(upgradeLegacyBarcodes(once)).toBe(once);
  });
  it('solo cambia el código: el resto del producto queda igual', () => {
    const [before] = legacy;
    const [after] = upgradeLegacyBarcodes([before]);
    expect({ ...after, barcode: before.barcode }).toEqual(before);
  });
});

describe('Datos de demo: mismos códigos que la bodega 3D', () => {
  it('"Restablecer datos de demo" y el registro (demo y productos típicos) usan los EAN-13 de la bodega 3D', async () => {
    const { starterData } = await import('../data/starters');
    const codes3D = INITIAL_PRODUCTS.map((p) => p.barcode); // la bodega 3D dibuja estos
    for (const choice of ['demo', 'tipicos'] as const) {
      const codes = starterData(choice).products.map((p) => p.barcode);
      expect(codes).toEqual(codes3D);
      expect(codes.every(isValidEan13)).toBe(true);
    }
  });
});
