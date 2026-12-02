import { Product, ProductCategory, UnitOfMeasure } from '../types';

/**
 * Distribución de la bodega 3D (funciones puras, en metros).
 * Ejes: x = izquierda/derecha, y = altura, z = fondo (−) / calle (+).
 * El local va de x −4 a 4 y de z −5 a 5; la puerta está en z = 5 y el toldo afuera.
 */

export const ROOM = { minX: -4, maxX: 4, minZ: -5, maxZ: 5, height: 3 } as const;
/** Hasta dónde se puede caminar por la vereda, bajo el toldo. */
export const STREET_MAX_Z = 9.5;
export const DOOR_HALF_WIDTH = 1.3;
export const EYE_HEIGHT = 1.6;
export const PLAYER_RADIUS = 0.3;

export const SHELF_DEPTH = 0.45;
export const SHELF_HEIGHT = 1.95;
/** Altura de cada repisa (la base donde se apoyan los productos). */
export const SHELF_LEVELS = [0.12, 0.58, 1.04, 1.5];

export interface ShelfDef {
  category: ProductCategory;
  /** Centro de la góndola, a nivel del piso. */
  x: number;
  z: number;
  /** Ancho a lo largo del frente. */
  width: number;
  /** Giro en Y: 0 = mira hacia la calle (+z). */
  rotationY: number;
  /** Refrigerador con puertas de vidrio (lácteos y bebidas) o estante abierto. */
  kind?: 'shelf' | 'fridge';
}

/** Lo que sobresale el refrigerador hacia adelante (puertas de vidrio). */
export const FRIDGE_FRONT = 0.1;
/** Alto del refrigerador con su copete iluminado. */
export const FRIDGE_HEIGHT = 2.25;

export const SHELVES: ShelfDef[] = [
  { category: 'Abarrotes', x: ROOM.minX + SHELF_DEPTH / 2 + 0.02, z: -0.5, width: 5.5, rotationY: Math.PI / 2 },
  { category: 'Snacks', x: ROOM.maxX - SHELF_DEPTH / 2 - 0.02, z: -0.5, width: 5.5, rotationY: -Math.PI / 2 },
  { category: 'Lácteos', x: -1.75, z: ROOM.minZ + SHELF_DEPTH / 2 + 0.02, width: 3.2, rotationY: 0, kind: 'fridge' },
  { category: 'Bebidas', x: 1.75, z: ROOM.minZ + SHELF_DEPTH / 2 + 0.02, width: 3.2, rotationY: 0, kind: 'fridge' },
  { category: 'Limpieza', x: 0, z: -1.4, width: 2.6, rotationY: 0 }
];

/** Mostrador con la caja, a la derecha de la entrada. */
export const COUNTER = { x: 2.55, z: 3.3, width: 2.3, depth: 0.7, height: 1.0 } as const;

/** Don Pepe atiende detrás del mostrador, mirando hacia adentro de la tienda. */
export const CASHIER = { x: 2.75, z: 4.3 } as const;
/** Zona del cajero (detrás del mostrador): no se puede entrar. */
export const CASHIER_ZONE = { minX: COUNTER.x - COUNTER.width / 2, maxX: ROOM.maxX, minZ: COUNTER.z + COUNTER.depth / 2, maxZ: ROOM.maxZ } as const;

/** Decoración que ocupa piso (adentro y en la vereda). */
export const DECOR = {
  plant: { x: -3.55, z: 4.4, size: 0.5 },
  sacks: { x: -3.5, z: 3.1, w: 0.55, d: 0.75 },
  planters: [
    { x: -3.5, z: 7.4, size: 0.7 },
    { x: 3.5, z: 7.4, size: 0.7 }
  ]
} as const;

// ---------------------------------------------------------------- Productos

export type ProductShape = 'box' | 'can' | 'bottle';
export interface ProductSize {
  shape: ProductShape;
  w: number;
  h: number;
  d: number;
}

/** Tamaño aproximado según el envase (no es a escala exacta, es para reconocerlo). */
export function productSize(unit: UnitOfMeasure): ProductSize {
  switch (unit) {
    case 'lata':
      return { shape: 'can', w: 0.085, h: 0.115, d: 0.085 };
    case 'botella':
      return { shape: 'bottle', w: 0.09, h: 0.28, d: 0.09 };
    case 'bolsa':
      return { shape: 'box', w: 0.16, h: 0.24, d: 0.07 };
    case 'paquete':
      return { shape: 'box', w: 0.17, h: 0.12, d: 0.06 };
    case 'kg':
      return { shape: 'box', w: 0.22, h: 0.1, d: 0.2 };
  }
}

export const FACING_GAP = 0.025;
export const MAX_FACINGS = 3;

/** Unidades que se ven en la repisa: hasta 3; un agotado deja su espacio vacío. */
export const facingsFor = (stock: number): number => Math.max(0, Math.min(MAX_FACINGS, Math.floor(stock)));

export interface Placement {
  productId: string;
  level: number;
  /** Centro del espacio del producto a lo largo del frente (coordenada local, 0 = centro de la góndola). */
  x: number;
  /** Ancho del espacio asignado. */
  slotWidth: number;
  facings: number;
  size: ProductSize;
}

/**
 * Reparte los productos de una góndola en sus repisas: el mismo número por repisa
 * (los primeros arriba, a la altura de la vista) y espacios iguales a lo ancho.
 */
export function planShelf(products: Product[], width: number, levels = SHELF_LEVELS.length): Placement[] {
  if (products.length === 0) return [];
  const perLevel = Math.ceil(products.length / levels);
  // Orden de llenado: repisa a la altura de los ojos primero, luego la de abajo, etc.
  const fillOrder = [2, 1, 3, 0].filter((l) => l < levels);
  const out: Placement[] = [];
  products.forEach((p, i) => {
    const level = fillOrder[Math.floor(i / perLevel)] ?? fillOrder[fillOrder.length - 1];
    const inLevel = products.slice(Math.floor(i / perLevel) * perLevel, Math.floor(i / perLevel) * perLevel + perLevel).length;
    const k = i % perLevel;
    const slotWidth = (width - 0.1) / inLevel;
    out.push({
      productId: p.id,
      level,
      x: -((width - 0.1) / 2) + slotWidth * (k + 0.5),
      slotWidth,
      facings: facingsFor(p.stock),
      size: productSize(p.unit)
    });
  });
  return out;
}

/** Ancho que ocupan las unidades de un producto en su espacio. */
export const facingsWidth = (pl: Placement): number =>
  Math.max(1, pl.facings) * pl.size.w + (Math.max(1, pl.facings) - 1) * FACING_GAP;

// ---------------------------------------------------------------- Choques

export interface Box2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Huella en el piso de una góndola, ya girada. */
export function shelfFootprint(s: ShelfDef): Box2D {
  const sideways = Math.abs(Math.sin(s.rotationY)) > 0.5;
  // El refrigerador sobresale hacia su frente (dirección en la que mira)
  const front = s.kind === 'fridge' ? FRIDGE_FRONT : 0;
  const depth = SHELF_DEPTH + front;
  const shift = front / 2;
  const cx = s.x + Math.sin(s.rotationY) * shift;
  const cz = s.z + Math.cos(s.rotationY) * shift;
  const halfX = (sideways ? depth : s.width) / 2;
  const halfZ = (sideways ? s.width : depth) / 2;
  return { minX: cx - halfX, maxX: cx + halfX, minZ: cz - halfZ, maxZ: cz + halfZ };
}

const square = (c: { x: number; z: number; size: number }): Box2D => ({
  minX: c.x - c.size / 2,
  maxX: c.x + c.size / 2,
  minZ: c.z - c.size / 2,
  maxZ: c.z + c.size / 2
});

/** Todo lo que no se puede atravesar: góndolas, mostrador, zona del cajero, decoración y la pared del frente (menos la puerta). */
export function colliders(): Box2D[] {
  const wall = 0.1;
  return [
    ...SHELVES.map(shelfFootprint),
    {
      minX: COUNTER.x - COUNTER.width / 2,
      maxX: COUNTER.x + COUNTER.width / 2,
      minZ: COUNTER.z - COUNTER.depth / 2,
      maxZ: COUNTER.z + COUNTER.depth / 2
    },
    { minX: ROOM.minX - 1, maxX: -DOOR_HALF_WIDTH, minZ: ROOM.maxZ - wall, maxZ: ROOM.maxZ + wall },
    { minX: DOOR_HALF_WIDTH, maxX: ROOM.maxX + 1, minZ: ROOM.maxZ - wall, maxZ: ROOM.maxZ + wall },
    { ...CASHIER_ZONE },
    square(DECOR.plant),
    {
      minX: DECOR.sacks.x - DECOR.sacks.w / 2,
      maxX: DECOR.sacks.x + DECOR.sacks.w / 2,
      minZ: DECOR.sacks.z - DECOR.sacks.d / 2,
      maxZ: DECOR.sacks.z + DECOR.sacks.d / 2
    },
    ...DECOR.planters.map(square)
  ];
}

/** Límites por donde se puede caminar (adentro y la vereda). */
export const WALK_BOUNDS: Box2D = { minX: ROOM.minX, maxX: ROOM.maxX, minZ: ROOM.minZ, maxZ: STREET_MAX_Z };

const hits = (x: number, z: number, r: number, b: Box2D): boolean =>
  x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ;

/**
 * Mueve a la persona sin atravesar muebles ni paredes.
 * Prueba x y z por separado para que pueda deslizarse a lo largo de una góndola.
 */
export function moveWithCollisions(
  pos: { x: number; z: number },
  delta: { x: number; z: number },
  boxes: Box2D[],
  radius = PLAYER_RADIUS,
  bounds: Box2D = WALK_BOUNDS
): { x: number; z: number } {
  const clampX = (x: number) => Math.min(bounds.maxX - radius, Math.max(bounds.minX + radius, x));
  const clampZ = (z: number) => Math.min(bounds.maxZ - radius, Math.max(bounds.minZ + radius, z));
  let { x, z } = pos;
  // En pasos cortos: un salto largo (un cuadro que se trabó) no debe atravesar una pared delgada
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(delta.x), Math.abs(delta.z)) / MAX_STEP));
  for (let i = 0; i < steps; i++) {
    const nx = clampX(x + delta.x / steps);
    if (!boxes.some((b) => hits(nx, z, radius, b))) x = nx;
    const nz = clampZ(z + delta.z / steps);
    if (!boxes.some((b) => hits(x, nz, radius, b))) z = nz;
  }
  return { x, z };
}

/** Paso máximo al revisar choques (más chico que la pared más delgada). */
const MAX_STEP = 0.05;

/** Punto de partida: en la vereda, bajo el toldo, mirando la tienda. */
export const START = { x: 0, z: 9, yaw: 0 } as const;
