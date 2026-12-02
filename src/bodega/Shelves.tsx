import React, { forwardRef, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Product } from '../types';
import { AISLES } from '../components/sell/aisles';
import { FACING_GAP, FRIDGE_FRONT, FRIDGE_HEIGHT, SHELF_DEPTH, SHELF_HEIGHT, SHELF_LEVELS, SHELVES, ShelfDef, planShelf } from './layout';
import { BRAND, shelfTagTexture, signTexture } from './labels';
import { ProductLook, ProductUnit, makeProductLook } from './products3d';

const BOARD = 0.03;
const accentOf = (category: string) => AISLES.find((a) => a.id === category)?.accent ?? BRAND.caramelo;
const labelOf = (category: string) => AISLES.find((a) => a.id === category)?.label ?? category;

interface ShelvesProps {
  products: Product[];
  hoveredId: string | null;
  /** Producto que se está viendo de cerca: se oculta de la repisa mientras tanto. */
  selectedId: string | null;
}

/**
 * Todas las góndolas. El grupo que devuelve el ref contiene solo lo que se puede
 * tocar (productos y cenefas), cada malla con `userData.productId`.
 */
export const Shelves = forwardRef<THREE.Group, ShelvesProps>(({ products, hoveredId, selectedId }, ref) => {
  const looks = useMemo(() => new Map(products.map((p) => [p.id, makeProductLook(p)])), [products]);
  const tags = useMemo(() => new Map(products.map((p) => [p.id, shelfTagTexture(p)])), [products]);

  // Resalta el producto que se mira (todas sus unidades comparten la etiqueta)
  useEffect(() => {
    const look = hoveredId ? looks.get(hoveredId) : undefined;
    if (look) look.label.emissiveIntensity = 0.35;
    return () => {
      if (look) look.label.emissiveIntensity = 0;
    };
  }, [hoveredId, looks]);

  return (
    <group ref={ref}>
      {SHELVES.map((shelf) => (
        <Shelf
          key={shelf.category}
          shelf={shelf}
          items={products.filter((p) => p.category === shelf.category)}
          looks={looks}
          tags={tags}
          selectedId={selectedId}
        />
      ))}
    </group>
  );
});
Shelves.displayName = 'Shelves';

const Shelf: React.FC<{
  shelf: ShelfDef;
  items: Product[];
  looks: Map<string, ProductLook>;
  tags: Map<string, THREE.Texture>;
  selectedId: string | null;
}> = ({ shelf, items, looks, tags, selectedId }) => {
  const plan = useMemo(() => planShelf(items, shelf.width), [items, shelf.width]);
  const accent = accentOf(shelf.category);
  const sign = useMemo(() => signTexture(labelOf(shelf.category), '', accent, '#FFFFFF', 1024, 200), [shelf.category, accent]);
  const frame = useMemo(() => new THREE.MeshStandardMaterial({ color: '#E9DFCB', roughness: 0.8 }), []);
  const fridge = shelf.kind === 'fridge';
  // En el refrigerador el fondo es una luz fría; en el estante, el color de la góndola
  const back = useMemo(
    () =>
      fridge
        ? new THREE.MeshStandardMaterial({ color: '#F4FAFF', emissive: '#DDEEFF', emissiveIntensity: 0.55 })
        : new THREE.MeshStandardMaterial({ color: accent, roughness: 0.9 }),
    [accent, fridge]
  );
  const W = shelf.width;

  return (
    <group position={[shelf.x, 0, shelf.z]} rotation-y={shelf.rotationY}>
      {/* Fondo de color de la góndola, costados y repisas */}
      <mesh position={[0, SHELF_HEIGHT / 2, -SHELF_DEPTH / 2 + 0.01]} material={back}>
        <boxGeometry args={[W, SHELF_HEIGHT, 0.02]} />
      </mesh>
      {[-W / 2, W / 2].map((x) => (
        <mesh key={x} position={[x, SHELF_HEIGHT / 2, 0]} material={frame}>
          <boxGeometry args={[0.04, SHELF_HEIGHT, SHELF_DEPTH]} />
        </mesh>
      ))}
      {SHELF_LEVELS.map((y) => (
        <mesh key={y} position={[0, y - BOARD / 2, 0]} material={frame}>
          <boxGeometry args={[W, BOARD, SHELF_DEPTH]} />
        </mesh>
      ))}
      {/* Letrero de la categoría (en el refrigerador va en el copete iluminado) */}
      {fridge ? (
        <FridgeShell width={W} accent={accent} sign={sign} />
      ) : (
        <mesh position={[0, SHELF_HEIGHT + 0.16, SHELF_DEPTH / 2 - 0.05]}>
          <planeGeometry args={[Math.min(W, 2.2), 0.42]} />
          <meshStandardMaterial map={sign} />
        </mesh>
      )}

      {plan.map((pl) => {
        const look = looks.get(pl.productId)!;
        const y = SHELF_LEVELS[pl.level];
        const n = pl.facings;
        const step = pl.size.w + FACING_GAP;
        const tagW = Math.min(pl.slotWidth - 0.03, 0.32);
        return (
          <group key={pl.productId}>
            {pl.productId !== selectedId &&
              Array.from({ length: n }, (_, i) => (
                <ProductUnit
                  key={i}
                  look={look}
                  productId={pl.productId}
                  position={[pl.x + (i - (n - 1) / 2) * step, y, SHELF_DEPTH / 2 - pl.size.d / 2 - 0.04]}
                />
              ))}
            {/* Cenefa con nombre, precio y código (también se puede tocar, aunque esté agotado) */}
            <mesh position={[pl.x, y - BOARD - tagW / 3.2 / 2 + 0.015, SHELF_DEPTH / 2 + 0.004]} userData={{ productId: pl.productId }}>
              <planeGeometry args={[tagW, tagW / 3.2]} />
              <meshStandardMaterial map={tags.get(pl.productId)} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/**
 * Carcasa del refrigerador: costados, copete con el letrero iluminado, zócalo y
 * puertas de vidrio con marco y manija. El vidrio no intercepta los clics
 * (raycast vacío): los productos se eligen a través de él.
 */
const FridgeShell: React.FC<{ width: number; accent: string; sign: THREE.Texture }> = ({ width, accent, sign }) => {
  const m = useMemo(
    () => ({
      body: new THREE.MeshStandardMaterial({ color: '#F2F2F0', roughness: 0.5, metalness: 0.2 }),
      frame: new THREE.MeshStandardMaterial({ color: '#3C3F44', roughness: 0.4, metalness: 0.5 }),
      handle: new THREE.MeshStandardMaterial({ color: '#C9CDD2', roughness: 0.3, metalness: 0.8 }),
      glass: new THREE.MeshStandardMaterial({
        color: '#CFE8F5',
        transparent: true,
        opacity: 0.16,
        roughness: 0.05,
        metalness: 0.1,
        depthWrite: false
      }),
      header: new THREE.MeshStandardMaterial({ map: sign, emissive: new THREE.Color('#FFFFFF'), emissiveMap: sign, emissiveIntensity: 0.45 }),
      stripe: new THREE.MeshStandardMaterial({ color: accent })
    }),
    [accent, sign]
  );
  const depth = SHELF_DEPTH + FRIDGE_FRONT;
  const cz = FRIDGE_FRONT / 2;
  const glassZ = SHELF_DEPTH / 2 + FRIDGE_FRONT - 0.012;
  const headerH = FRIDGE_HEIGHT - SHELF_HEIGHT;
  const doors = Math.max(2, Math.round(width / 1.05));
  const doorW = width / doors;
  const noRaycast = () => null;
  return (
    <group>
      {/* Costados y techo */}
      {[-width / 2 - 0.03, width / 2 + 0.03].map((x) => (
        <mesh key={x} material={m.body} position={[x, FRIDGE_HEIGHT / 2, cz]}>
          <boxGeometry args={[0.06, FRIDGE_HEIGHT, depth]} />
        </mesh>
      ))}
      <mesh material={m.body} position={[0, SHELF_HEIGHT + headerH / 2, cz]}>
        <boxGeometry args={[width + 0.12, headerH, depth]} />
      </mesh>
      {/* Copete iluminado con el nombre de la categoría */}
      <mesh material={m.header} position={[0, SHELF_HEIGHT + headerH / 2, depth / 2 + cz + 0.002]}>
        <planeGeometry args={[Math.min(width, 2.2), headerH * 0.8]} />
      </mesh>
      <mesh material={m.stripe} position={[0, SHELF_HEIGHT + 0.015, depth / 2 + cz + 0.003]}>
        <planeGeometry args={[width + 0.1, 0.03]} />
      </mesh>
      {/* Zócalo */}
      <mesh material={m.frame} position={[0, 0.05, glassZ]}>
        <boxGeometry args={[width + 0.12, 0.1, 0.03]} />
      </mesh>
      {/* Puertas de vidrio */}
      {Array.from({ length: doors }, (_, i) => {
        const x = -width / 2 + doorW * (i + 0.5);
        const h = SHELF_HEIGHT - 0.1;
        const y = 0.1 + h / 2;
        return (
          <group key={i}>
            <mesh material={m.glass} position={[x, y, glassZ]} raycast={noRaycast}>
              <planeGeometry args={[doorW - 0.04, h]} />
            </mesh>
            {/* Marco */}
            <mesh material={m.frame} position={[x - doorW / 2 + 0.015, y, glassZ]} raycast={noRaycast}>
              <boxGeometry args={[0.03, h, 0.03]} />
            </mesh>
            <mesh material={m.frame} position={[x, 0.1 + h - 0.015, glassZ]} raycast={noRaycast}>
              <boxGeometry args={[doorW, 0.03, 0.03]} />
            </mesh>
            {/* Manija */}
            <mesh material={m.handle} position={[x + (i % 2 === 0 ? doorW / 2 - 0.09 : -doorW / 2 + 0.09), 1.05, glassZ + 0.035]} raycast={noRaycast}>
              <boxGeometry args={[0.025, 0.55, 0.025]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};
