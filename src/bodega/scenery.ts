import { ROOM, STREET_MAX_Z } from './layout';

/**
 * La calle alrededor de la bodega (funciones puras, en metros).
 * Fila de casas a los costados de la tienda (misma línea de fachada, z = 5)
 * y otra fila al frente, cruzando la pista. Se generan con semilla fija:
 * siempre salen iguales.
 */

/** Medidas de la calle, desde la fachada hacia afuera (+z). */
export const STREET = {
  /** Borde de la vereda de la tienda (sardinel). */
  curbZ: STREET_MAX_Z + 3,
  /** Ancho de la pista. */
  roadWidth: 8,
  /** Ancho de la vereda de enfrente. */
  farWalk: 2.5,
  /** Hasta dónde llega la calle a cada lado. */
  halfLength: 48
} as const;

export const ROAD_FAR_Z = STREET.curbZ + STREET.roadWidth;
export const FAR_FACADE_Z = ROAD_FAR_Z + STREET.farWalk;

/** Colores de fachada típicos de Lima. */
export const FACADE_COLORS = ['#E8C27A', '#9FC9C4', '#E6A9A0', '#C9D7A8', '#F1E3C6', '#B7C6DD', '#E3B48A', '#D8C3E0'];

export interface House {
  /** Centro de la fachada en x. */
  x: number;
  /** Línea de la fachada (la cara que mira a la calle). */
  facadeZ: number;
  /** +1 = mira a +z (fila de la tienda); −1 = mira a −z (fila de enfrente). */
  facing: 1 | -1;
  width: number;
  height: number;
  depth: number;
  color: string;
  floors: 1 | 2;
  /** Cortina metálica (negocio cerrado) en vez de puerta. */
  shutter: boolean;
  /** Segundo piso a medio construir, con fierros (muy limeño). */
  rebar: boolean;
}

/** Pseudoaleatorio con semilla (mulberry32). */
export function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Separación entre la tienda (o una casa) y la siguiente. */
const GAP = 0.06;

/** Fila de casas desde `fromX` hacia `dir` (+1 derecha, −1 izquierda) hasta el final de la calle. */
function row(fromX: number, dir: 1 | -1, facadeZ: number, facing: 1 | -1, next: () => number): House[] {
  const out: House[] = [];
  let edge = fromX;
  // Avanza en la dirección de la fila hasta pasar el final de la calle
  while (dir * edge < STREET.halfLength) {
    const width = 4.5 + Math.round(next() * 6) / 2; // 4.5 a 7.5 m
    const floors: 1 | 2 = next() < 0.55 ? 2 : 1;
    out.push({
      x: edge + (dir * width) / 2,
      facadeZ,
      facing,
      width,
      height: floors === 2 ? 5.6 + next() * 0.8 : 3.1 + next() * 0.5,
      depth: 8,
      color: FACADE_COLORS[Math.floor(next() * FACADE_COLORS.length)],
      floors,
      shutter: next() < 0.25,
      rebar: floors === 1 && next() < 0.4
    });
    edge += dir * (width + GAP);
  }
  return out;
}

/** Todas las casas: a los lados de la tienda y en la acera de enfrente. */
export function streetHouses(seed = 2026): House[] {
  const next = rng(seed);
  const side = ROOM.maxX + 0.12; // la pared de la tienda tiene 0.1 de grosor
  return [
    ...row(side, 1, ROOM.maxZ, 1, next),
    ...row(-side, -1, ROOM.maxZ, 1, next),
    // Enfrente: una sola fila continua que tapa el horizonte
    ...row(-STREET.halfLength, 1, FAR_FACADE_Z, -1, next)
  ];
}

/** Árboles en la vereda, junto al sardinel (sin tapar la vista de la tienda desde la entrada). */
export function streetTrees(): { x: number; z: number; scale: number }[] {
  const next = rng(77);
  const out: { x: number; z: number; scale: number }[] = [];
  for (let x = -42; x <= 42; x += 7) {
    if (Math.abs(x) < 6) continue; // frente a la tienda queda despejado
    out.push({ x: x + (next() - 0.5), z: STREET.curbZ - 0.7, scale: 0.85 + next() * 0.35 });
    out.push({ x: x + 3.5 + (next() - 0.5), z: FAR_FACADE_Z - 1.1, scale: 0.8 + next() * 0.3 });
  }
  return out;
}

/** Postes de luz en la vereda de la tienda. */
export const LAMP_POSTS = [-12, -5.2, 5.2, 12, 24, -24].map((x) => ({ x, z: STREET.curbZ - 0.3 }));
