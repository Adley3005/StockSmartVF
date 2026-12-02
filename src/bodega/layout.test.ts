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
  shelfFootprint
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
