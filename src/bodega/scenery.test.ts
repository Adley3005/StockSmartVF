import { describe, it, expect } from 'vitest';
import { FAR_FACADE_Z, LAMP_POSTS, STREET, streetHouses, streetTrees } from './scenery';
import { ROOM, WALK_BOUNDS, DOOR_HALF_WIDTH } from './layout';

describe('Calle alrededor de la bodega', () => {
  const houses = streetHouses();
  const span = (h: { x: number; width: number }) => [h.x - h.width / 2, h.x + h.width / 2] as const;

  it('siempre sale igual (semilla fija)', () => {
    expect(streetHouses()).toEqual(houses);
  });
  it('las casas de los costados no se meten en la tienda ni se encima entre sí', () => {
    const side = houses.filter((h) => h.facing === 1);
    for (const h of side) {
      const [a, b] = span(h);
      expect(b <= ROOM.minX || a >= ROOM.maxX).toBe(true);
    }
    const sorted = [...side].sort((p, q) => p.x - q.x);
    for (let i = 1; i < sorted.length; i++) expect(span(sorted[i - 1])[1]).toBeLessThanOrEqual(span(sorted[i])[0] + 1e-9);
  });
  it('hay casas a ambos lados y la calle de enfrente queda cerrada de punta a punta', () => {
    expect(houses.some((h) => h.facing === 1 && h.x < ROOM.minX)).toBe(true);
    expect(houses.some((h) => h.facing === 1 && h.x > ROOM.maxX)).toBe(true);
    const far = houses.filter((h) => h.facing === -1).sort((p, q) => p.x - q.x);
    expect(span(far[0])[0]).toBeLessThanOrEqual(-STREET.halfLength + 0.01);
    expect(span(far[far.length - 1])[1]).toBeGreaterThanOrEqual(STREET.halfLength);
    for (let i = 1; i < far.length; i++) expect(span(far[i])[0] - span(far[i - 1])[1]).toBeLessThan(0.1); // sin huecos
    expect(far.every((h) => h.facadeZ === FAR_FACADE_Z)).toBe(true);
  });
  it('los árboles y postes no están en la zona por donde se camina ni frente a la puerta', () => {
    for (const t of [...streetTrees(), ...LAMP_POSTS]) {
      const inWalk = t.x > WALK_BOUNDS.minX && t.x < WALK_BOUNDS.maxX && t.z > WALK_BOUNDS.minZ && t.z < WALK_BOUNDS.maxZ;
      expect(inWalk).toBe(false);
      expect(Math.abs(t.x) > DOOR_HALF_WIDTH || t.z > STREET.curbZ - 1).toBe(true);
    }
  });
});
