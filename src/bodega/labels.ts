import * as THREE from 'three';
import { Product } from '../types';
import { encodeEan13, isValidEan13 } from '../domain/barcode';
import { formatCurrency, getStockStatus } from '../utils/helpers';

/**
 * Texturas dibujadas con canvas (sin imágenes ni logos de marcas reales):
 * empaques genéricos, cenefas de precio, letreros y códigos de barras EAN-13.
 */

const FONT = '"DM Sans", system-ui, sans-serif';
const DISPLAY = '"Bricolage Grotesque", "DM Sans", system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';

export const BRAND = {
  espresso: '#3B2A1E',
  cacao: '#6B4A33',
  caramelo: '#B07A4F',
  ambar: '#D9A441',
  crema: '#F6EFDF',
  rojo: '#C8372D',
  verde: '#4C8A4F'
} as const;

/** Colores de empaque: variados, para que cada producto se distinga en la repisa. */
const PACK_COLORS = ['#C8372D', '#2F6DB5', '#D9A441', '#3E8E5A', '#7A4FA0', '#E07B39', '#1F8A8A', '#B5487A', '#5B6B2E', '#8C2F39'];

const hash = (s: string): number => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
};

const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d')! };
};

const toTexture = (c: HTMLCanvasElement): THREE.CanvasTexture => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

/** Parte un texto en líneas que entren en `maxWidth`. */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width <= maxWidth || !line) line = next;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = kept[maxLines - 1].replace(/\s*\S*$/, '…');
    return kept;
  }
  return lines;
}

/**
 * Dibuja un EAN-13 con sus zonas en blanco y los dígitos debajo, como en un empaque.
 * `x, y` es la esquina superior izquierda; devuelve el ancho total dibujado.
 */
export function drawEan13(
  ctx: CanvasRenderingContext2D,
  code: string,
  x: number,
  y: number,
  moduleW: number,
  barH: number,
  withDigits = true
): number {
  const quiet = 11 * moduleW;
  const width = quiet * 2 + 95 * moduleW;
  const digitH = withDigits ? Math.round(moduleW * 9) : 0;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x, y, width, barH + digitH + moduleW * 2);
  if (!isValidEan13(code)) {
    ctx.fillStyle = BRAND.rojo;
    ctx.font = `700 ${Math.round(moduleW * 8)}px ${FONT}`;
    ctx.fillText('Código no válido', x + quiet, y + barH / 2);
    return width;
  }
  const bits = encodeEan13(code);
  ctx.fillStyle = '#000000';
  const guards = new Set([0, 1, 2, 45, 46, 47, 48, 49, 92, 93, 94]);
  for (let i = 0; i < 95; i++) {
    if (bits[i] !== '1') continue;
    const long = withDigits && guards.has(i);
    ctx.fillRect(x + quiet + i * moduleW, y + moduleW, moduleW, barH + (long ? digitH * 0.55 : 0));
  }
  if (withDigits) {
    ctx.font = `500 ${Math.round(moduleW * 8.5)}px ${MONO}`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'center';
    const ty = y + moduleW + barH + moduleW;
    ctx.fillText(code[0], x + quiet - moduleW * 5, ty);
    for (let i = 0; i < 6; i++) ctx.fillText(code[1 + i], x + quiet + (3 + i * 7 + 3.5) * moduleW, ty);
    for (let i = 0; i < 6; i++) ctx.fillText(code[7 + i], x + quiet + (50 + i * 7 + 3.5) * moduleW, ty);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
  return width;
}

/** Código grande para la pantalla de "ver producto" (para escanearlo con el celular). */
export function makeBarcodeCanvas(code: string, moduleW = 4, barH = 170): HTMLCanvasElement {
  const width = (95 + 22) * moduleW;
  const { c, ctx } = canvas(width, barH + moduleW * 12);
  drawEan13(ctx, code, 0, 0, moduleW, barH);
  return c;
}

/** Color del empaque de un producto (fijo para cada nombre). */
export const packColor = (p: Product): string => PACK_COLORS[hash(p.name) % PACK_COLORS.length];

/**
 * Etiqueta del empaque. Para latas y botellas la etiqueta se repite dos veces
 * porque envuelve el cilindro y así se ve de frente.
 */
export function productLabelTexture(p: Product, wrapAround: boolean): THREE.CanvasTexture {
  const W = wrapAround ? 1024 : 512;
  const H = 512;
  const { c, ctx } = canvas(W, H);
  const bg = packColor(p);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const drawFace = (ox: number) => {
    const fw = 512;
    // Franja clara con el nombre
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.roundRect(ox + 36, 120, fw - 72, 250, 28);
    ctx.fill();
    ctx.fillStyle = BRAND.espresso;
    ctx.font = `800 64px ${DISPLAY}`;
    ctx.textAlign = 'center';
    const lines = wrap(ctx, p.name, fw - 110, 3);
    const lh = 70;
    const top = 245 - ((lines.length - 1) * lh) / 2;
    lines.forEach((l, i) => ctx.fillText(l, ox + fw / 2, top + i * lh + 22));
    // Detalle decorativo genérico
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(ox + fw / 2, 64, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bg;
    ctx.font = `800 34px ${DISPLAY}`;
    ctx.fillText(p.name.trim()[0]?.toUpperCase() ?? '•', ox + fw / 2, 77);
    ctx.textAlign = 'left';
  };
  drawFace(0);
  if (wrapAround) drawFace(512);

  // Código pequeño abajo, como en un empaque real
  if (!wrapAround) drawEan13(ctx, p.barcode, 120, 400, 2.2, 60, false);
  return toTexture(c);
}

/** Cenefa de precio bajo el producto: nombre, precio, estado de stock y código. */
export function shelfTagTexture(p: Product): THREE.CanvasTexture {
  const { c, ctx } = canvas(512, 160);
  const status = getStockStatus(p);
  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = status === 'Agotado' ? BRAND.rojo : BRAND.ambar;
  ctx.fillRect(0, 0, 512, 10);

  ctx.fillStyle = BRAND.espresso;
  ctx.font = `700 30px ${FONT}`;
  wrap(ctx, p.name, 300, 2).forEach((l, i) => ctx.fillText(l, 16, 50 + i * 34));
  ctx.font = `800 52px ${DISPLAY}`;
  ctx.textAlign = 'right';
  ctx.fillText(formatCurrency(p.price), 496, 66);
  ctx.textAlign = 'left';

  if (status === 'Agotado') {
    ctx.fillStyle = BRAND.rojo;
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText('AGOTADO', 16, 145);
  } else {
    drawEan13(ctx, p.barcode, 300, 92, 1.6, 44, false);
  }
  return toTexture(c);
}

/** Letrero de texto (toldo, góndolas). */
export function signTexture(title: string, subtitle: string, bg: string, fg: string, w = 1024, h = 256): THREE.CanvasTexture {
  const { c, ctx } = canvas(w, h);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  // El título se achica hasta que entre a lo ancho
  let size = Math.round(h * 0.42);
  ctx.font = `800 ${size}px ${DISPLAY}`;
  while (size > 12 && ctx.measureText(title).width > w * 0.92) {
    size -= 4;
    ctx.font = `800 ${size}px ${DISPLAY}`;
  }
  ctx.fillText(title, w / 2, subtitle ? h * 0.55 : h * 0.5 + size * 0.36);
  if (subtitle) {
    ctx.font = `600 ${Math.round(h * 0.2)}px ${FONT}`;
    ctx.fillText(subtitle, w / 2, h * 0.86);
  }
  return toTexture(c);
}

/** Rayas del toldo (ámbar y crema). */
export function awningTexture(): THREE.CanvasTexture {
  const { c, ctx } = canvas(512, 64);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? BRAND.ambar : BRAND.crema;
    ctx.fillRect(i * 64, 0, 64, 64);
  }
  const t = toTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  return t;
}

/** Piso de mayólica (cuadros crema y caramelo claro). */
export function floorTexture(): THREE.CanvasTexture {
  const { c, ctx } = canvas(128, 128);
  ctx.fillStyle = '#EFE4CC';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#D9C3A0';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillRect(64, 64, 64, 64);
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(8, 10);
  t.magFilter = THREE.NearestFilter;
  return t;
}

const HAND = '"Caveat", "DM Sans", cursive';

/** Pizarra de ofertas escrita a mano (tiza sobre verde, marco de madera). */
export function chalkboardTexture(title: string, lines: { text: string; price: string }[]): THREE.CanvasTexture {
  const W = 768;
  const H = 512;
  const { c, ctx } = canvas(W, H);
  ctx.fillStyle = '#8A5A3B';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#2F4A3A';
  ctx.fillRect(22, 22, W - 44, H - 44);
  ctx.fillStyle = '#F4F1E8';
  ctx.textAlign = 'center';
  ctx.font = `600 84px ${HAND}`;
  ctx.fillText(title, W / 2, 110);
  ctx.fillStyle = BRAND.ambar;
  ctx.fillRect(W / 2 - 150, 128, 300, 4);
  ctx.textAlign = 'left';
  lines.slice(0, 4).forEach((l, i) => {
    const y = 205 + i * 72;
    ctx.fillStyle = '#F4F1E8';
    ctx.font = `600 52px ${HAND}`;
    let text = l.text;
    while (ctx.measureText(text).width > W - 300 && text.length > 4) text = text.slice(0, -2);
    if (text !== l.text) text = text.trimEnd() + '…';
    ctx.fillText(text, 60, y);
    ctx.fillStyle = '#FFE28A';
    ctx.textAlign = 'right';
    ctx.fillText(l.price, W - 60, y);
    ctx.textAlign = 'left';
  });
  return toTexture(c);
}

/** Esfera del reloj de pared (las agujas se dibujan aparte y se mueven). */
export function clockFaceTexture(): THREE.CanvasTexture {
  const { c, ctx } = canvas(256, 256);
  ctx.fillStyle = '#FFFDF7';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = BRAND.espresso;
  ctx.font = `800 30px ${DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let h = 1; h <= 12; h++) {
    const a = (h / 12) * Math.PI * 2;
    ctx.fillText(String(h), 128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96);
  }
  return toTexture(c);
}
