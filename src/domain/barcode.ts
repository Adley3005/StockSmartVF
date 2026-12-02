/**
 * Códigos de barras EAN-13 (funciones puras).
 * - Dígito de control y validación.
 * - Codificación a 95 módulos (1 = barra, 0 = espacio) para dibujarlo.
 * - Comparación tolerante: los datos guardados antes de diciembre de 2026 tienen
 *   códigos de 12 dígitos (sin dígito de control); un lector entrega 13.
 */

const onlyDigits = (s: string): string => s.replace(/\D/g, '');

/** Dígito de control EAN-13 para los primeros 12 dígitos. */
export function ean13CheckDigit(first12: string): number {
  if (!/^\d{12}$/.test(first12)) throw new Error('Se necesitan exactamente 12 dígitos.');
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(first12[i]) * (i % 2 === 0 ? 1 : 3);
  return (10 - (sum % 10)) % 10;
}

/** 12 dígitos → EAN-13 completo (agrega el dígito de control). */
export const toEan13 = (first12: string): string => first12 + ean13CheckDigit(first12);

/** ¿Es un EAN-13 válido (13 dígitos y dígito de control correcto)? */
export function isValidEan13(code: string): boolean {
  return /^\d{13}$/.test(code) && ean13CheckDigit(code.slice(0, 12)) === Number(code[12]);
}

// Tablas del estándar (GS1): conjuntos L, G y R, y paridad según el primer dígito.
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const G = R.map((r) => [...r].reverse().join(''));
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

/** Tabla de lectura (patrón → dígito y conjunto), usada por la prueba de ida y vuelta. */
export const EAN13_TABLES = { L, G, R, PARITY } as const;

/**
 * Codifica un EAN-13 válido en 95 módulos:
 * guarda 101 · 6 dígitos (L/G) · guarda central 01010 · 6 dígitos (R) · guarda 101.
 */
export function encodeEan13(code: string): string {
  if (!isValidEan13(code)) throw new Error(`"${code}" no es un EAN-13 válido.`);
  const parity = PARITY[Number(code[0])];
  let bits = '101';
  for (let i = 1; i <= 6; i++) bits += (parity[i - 1] === 'L' ? L : G)[Number(code[i])];
  bits += '01010';
  for (let i = 7; i <= 12; i++) bits += R[Number(code[i])];
  return bits + '101';
}

/** Formas en que el mismo código puede llegar (12 sin control, UPC-A con 0 adelante, EAN-13). */
function variants(raw: string): Set<string> {
  const code = onlyDigits(raw);
  const out = new Set<string>();
  if (!code) return out;
  out.add(code);
  if (code.length === 12) {
    out.add(toEan13(code)); // dato viejo sin dígito de control
    out.add('0' + code); // UPC-A leído como EAN-13
  }
  // Solo un EAN-13 válido se reduce: así una lectura con el dígito de control mal no coincide
  if (code.length === 13 && isValidEan13(code)) {
    if (code.startsWith('0')) out.add(code.slice(1));
    out.add(code.slice(0, 12)); // EAN-13 contra un dato viejo de 12
  }
  return out;
}

/** ¿El código leído corresponde al guardado? Ignora espacios y guiones. */
export function sameBarcode(stored: string, scanned: string): boolean {
  if (!stored || !scanned) return false;
  const a = variants(stored);
  for (const v of variants(scanned)) if (a.has(v)) return true;
  return false;
}

/**
 * Códigos de la demo guardados antes de diciembre de 2026: 12 dígitos de la serie
 * 7750123000NN, sin dígito de control. Solo esa serie se corrige; un código de 12
 * dígitos de un producto real (UPC-A) no se toca.
 */
const LEGACY_DEMO_SERIES = /^7750123000\d{2}$/;

/** Código viejo de la demo → su EAN-13 (el mismo que usa la bodega 3D). Cualquier otro queda igual. */
export const upgradeLegacyBarcode = (code: string): string => (LEGACY_DEMO_SERIES.test(code) ? toEan13(code) : code);

/**
 * Corrige los códigos viejos de la demo en una lista de productos.
 * Si no hay nada que corregir devuelve la MISMA lista (no provoca escrituras ni renders).
 */
export function upgradeLegacyBarcodes<T extends { barcode: string }>(products: T[]): T[] {
  let changed = false;
  const next = products.map((p) => {
    const code = upgradeLegacyBarcode(p.barcode);
    if (code === p.barcode) return p;
    changed = true;
    return { ...p, barcode: code };
  });
  return changed ? next : products;
}

/** Busca el producto de un código leído (exacto primero; si no, tolerante). */
export function findByBarcode<T extends { barcode: string }>(items: T[], scanned: string): T | undefined {
  const clean = onlyDigits(scanned);
  if (!clean) return undefined;
  return items.find((p) => onlyDigits(p.barcode) === clean) ?? items.find((p) => sameBarcode(p.barcode, clean));
}
