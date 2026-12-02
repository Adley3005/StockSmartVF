import { describe, it, expect } from 'vitest';
import {
  COUNTER,
  DOOR_HALF_WIDTH,
  PLAYER_RADIUS,
  ROOM,
  SHELF_LEVELS,
  SHELVES,
  START,
  WALK_BOUNDS,
  colliders,
  facingsFor,
  facingsWidth,
  moveWithCollisions,
  planShelf,
  shelfFootprint,
  CASHIER,
  FRIDGE_FRONT,
  SHELF_DEPTH
} from './layout';
import { INITIAL_PRODUCTS } from '../data/mockData';

const overlap = (a: ReturnType<typeof shelfFootprint>, b: ReturnType<typeof shelfFootprint>) =>
  a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;

describe('Góndolas', () => {
  it('hay una por categoría y ninguna se cruza con otra ni con el mostrador', () => {
    expect(new Set(SHELVES.map((s) => s.category)).size).toBe(5);
    const boxes = [
      ...SHELVES.map(shelfFootprint),
      { minX: COUNTER.x - COUNTER.width / 2, maxX: COUNTER.x + COUNTER.width / 2, minZ: COUNTER.z - COUNTER.depth / 2, maxZ: COUNTER.z + COUNTER.depth / 2 }
    ];
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) expect(overlap(boxes[i], boxes[j])).toBe(false);
  });
  it('todas quedan dentro del local', () => {
    for (const b of SHELVES.map(shelfFootprint)) {
      expect(b.minX).toBeGreaterThanOrEqual(ROOM.minX);
      expect(b.maxX).toBeLessThanOrEqual(ROOM.maxX);
      expect(b.minZ).toBeGreaterThanOrEqual(ROOM.minZ);
      expect(b.maxZ).toBeLessThanOrEqual(ROOM.maxZ);
    }
  });
});

describe('planShelf: los 48 productos de la demo', () => {
  for (const shelf of SHELVES) {
    const items = INITIAL_PRODUCTS.filter((p) => p.category === shelf.category);
    it(`${shelf.category}: ${items.length} productos, todos ubicados, sin salirse ni encimarse`, () => {
      const plan = planShelf(items, shelf.width);
      expect(plan.map((p) => p.productId).sort()).toEqual(items.map((p) => p.id).sort());
      for (const pl of plan) {
        expect(pl.level).toBeGreaterThanOrEqual(0);
        expect(pl.level).toBeLessThan(SHELF_LEVELS.length);
        // Las unidades caben en su espacio
        expect(facingsWidth(pl)).toBeLessThanOrEqual(pl.slotWidth);
        expect(pl.x - pl.slotWidth / 2).toBeGreaterThanOrEqual(-shelf.width / 2);
        expect(pl.x + pl.slotWidth / 2).toBeLessThanOrEqual(shelf.width / 2);
      }
      // Dentro de una repisa los espacios no se tocan
      for (const level of new Set(plan.map((p) => p.level))) {
        const row = plan.filter((p) => p.level === level).sort((a, b) => a.x - b.x);
        for (let i = 1; i < row.length; i++) {
          expect(row[i - 1].x + row[i - 1].slotWidth / 2).toBeLessThanOrEqual(row[i].x - row[i].slotWidth / 2 + 1e-9);
        }
      }
      // Lo que sobresale de la repisa: ningún producto es más alto que el espacio entre repisas
      for (const pl of plan) expect(pl.size.h).toBeLessThan(SHELF_LEVELS[1] - SHELF_LEVELS[0]);
    });
  }
  it('la primera repisa que se llena es la de la altura de la vista', () => {
    const items = INITIAL_PRODUCTS.filter((p) => p.category === 'Limpieza');
    expect(planShelf(items, 2.6)[0].level).toBe(2);
  });
  it('sin productos no hay nada que ubicar', () => {
    expect(planShelf([], 3)).toEqual([]);
  });
});

describe('facingsFor', () => {
  it.each([
    [-1, 0],
    [0, 0],
    [1, 1],
    [3, 3],
    [50, 3],
    [2.7, 2]
  ])('stock %s → %i unidades a la vista', (stock, n) => {
    expect(facingsFor(stock)).toBe(n);
  });
});

describe('moveWithCollisions', () => {
  const boxes = colliders();
  it('se camina libre por el pasillo', () => {
    const r = moveWithCollisions({ x: 0, z: 3 }, { x: 0, z: -0.5 }, boxes);
    expect(r.x).toBe(0);
    expect(r.z).toBeCloseTo(2.5, 9);
  });
  it('no atraviesa la góndola central: se detiene antes', () => {
    const island = shelfFootprint(SHELVES.find((s) => s.category === 'Limpieza')!);
    // Un salto largo de una vez (cuadro trabado) tampoco la atraviesa
    const r = moveWithCollisions({ x: 0, z: 0 }, { x: 0, z: -2 }, boxes);
    expect(r.z - PLAYER_RADIUS).toBeGreaterThanOrEqual(island.maxZ - 1e-9);
    expect(r.z - PLAYER_RADIUS).toBeLessThan(island.maxZ + 0.05);
    // Paso a paso se acerca hasta el borde, sin entrar
    let p = { x: 0, z: 0 };
    for (let i = 0; i < 100; i++) p = moveWithCollisions(p, { x: 0, z: -0.02 }, boxes);
    expect(p.z - PLAYER_RADIUS).toBeGreaterThanOrEqual(island.maxZ - 1e-9);
  });
  it('se desliza a lo largo de un obstáculo (solo se bloquea el eje que choca)', () => {
    const r = moveWithCollisions({ x: -3.2, z: 0 }, { x: -0.5, z: 0.2 }, boxes);
    expect(r.x).toBe(-3.2); // la góndola de la pared lo frena en x
    expect(r.z).toBeCloseTo(0.2);
  });
  it('entra por la puerta pero no por la pared del frente', () => {
    expect(moveWithCollisions({ x: 0, z: 5.6 }, { x: 0, z: -1 }, boxes).z).toBeCloseTo(4.6);
    const wall = moveWithCollisions({ x: -2.5, z: 5.6 }, { x: 0, z: -1 }, boxes);
    expect(wall.z - PLAYER_RADIUS).toBeGreaterThanOrEqual(ROOM.maxZ + 0.1 - 1e-9); // se queda afuera
    expect(DOOR_HALF_WIDTH).toBeGreaterThan(PLAYER_RADIUS * 2);
  });
  it('no sale de los límites (paredes del costado, fondo, final de la vereda)', () => {
    expect(moveWithCollisions({ x: 0, z: 6.5 }, { x: 0, z: 5 }, boxes).z).toBeCloseTo(WALK_BOUNDS.maxZ - PLAYER_RADIUS);
    expect(moveWithCollisions({ x: 0, z: 6.5 }, { x: -9, z: 0 }, boxes).x).toBeCloseTo(WALK_BOUNDS.minX + PLAYER_RADIUS);
  });
  it('el punto de partida está libre', () => {
    expect(moveWithCollisions(START, { x: 0, z: 0 }, boxes)).toEqual({ x: START.x, z: START.z });
    expect(boxes.some((b) => START.x > b.minX - PLAYER_RADIUS && START.x < b.maxX + PLAYER_RADIUS && START.z > b.minZ - PLAYER_RADIUS && START.z < b.maxZ + PLAYER_RADIUS)).toBe(false);
  });
});

describe('Decoración y refrigeradores: no tapan el camino', () => {
  const boxes = colliders();
  const STEP = 0.1;
  const free = (x: number, z: number) =>
    x - PLAYER_RADIUS >= WALK_BOUNDS.minX &&
    x + PLAYER_RADIUS <= WALK_BOUNDS.maxX &&
    z - PLAYER_RADIUS >= WALK_BOUNDS.minZ &&
    z + PLAYER_RADIUS <= WALK_BOUNDS.maxZ &&
    !boxes.some((b) => x + PLAYER_RADIUS > b.minX && x - PLAYER_RADIUS < b.maxX && z + PLAYER_RADIUS > b.minZ && z - PLAYER_RADIUS < b.maxZ);

  // Todos los puntos a los que se puede llegar caminando desde la vereda (búsqueda en grilla)
  const key = (i: number, j: number) => `${i},${j}`;
  const toXZ = (i: number, j: number) => ({ x: WALK_BOUNDS.minX + i * STEP, z: WALK_BOUNDS.minZ + j * STEP });
  const reach = new Set<string>();
  const startI = Math.round((START.x - WALK_BOUNDS.minX) / STEP);
  const startJ = Math.round((START.z - WALK_BOUNDS.minZ) / STEP);
  const queue: [number, number][] = [[startI, startJ]];
  reach.add(key(startI, startJ));
  while (queue.length) {
    const [i, j] = queue.shift()!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di;
      const nj = j + dj;
      if (reach.has(key(ni, nj))) continue;
      const p = toXZ(ni, nj);
      if (!free(p.x, p.z)) continue;
      reach.add(key(ni, nj));
      queue.push([ni, nj]);
    }
  }
  const reachable = (x: number, z: number) => {
    const i = Math.round((x - WALK_BOUNDS.minX) / STEP);
    const j = Math.round((z - WALK_BOUNDS.minZ) / STEP);
    // Basta con llegar a menos de 20 cm del punto
    for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) if (reach.has(key(i + di, j + dj))) return true;
    return false;
  };

  it('desde la vereda se llega al frente de cada góndola y refrigerador', () => {
    for (const s of SHELVES) {
      const f = shelfFootprint(s);
      // Un paso delante del frente (hacia donde mira)
      const cx = (f.minX + f.maxX) / 2 + Math.sin(s.rotationY) * ((Math.abs(Math.sin(s.rotationY)) > 0.5 ? f.maxX - f.minX : f.maxZ - f.minZ) / 2 + 0.6);
      const cz = (f.minZ + f.maxZ) / 2 + Math.cos(s.rotationY) * ((Math.abs(Math.sin(s.rotationY)) > 0.5 ? f.maxX - f.minX : f.maxZ - f.minZ) / 2 + 0.6);
      expect(reachable(cx, cz), s.category).toBe(true);
    }
  });
  it('se llega al mostrador por el lado de los clientes, pero no detrás (donde está Don Pepe)', () => {
    expect(reachable(COUNTER.x, COUNTER.z - COUNTER.depth / 2 - 0.5)).toBe(true);
    expect(reachable(CASHIER.x, CASHIER.z)).toBe(false);
  });
  it('los refrigeradores sobresalen hacia adelante y siguen dentro del local', () => {
    for (const s of SHELVES.filter((x) => x.kind === 'fridge')) {
      const f = shelfFootprint(s);
      expect(f.maxZ - f.minZ).toBeCloseTo(SHELF_DEPTH + FRIDGE_FRONT);
      expect(f.minZ).toBeGreaterThanOrEqual(ROOM.minZ);
    }
  });
});
