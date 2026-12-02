import React, { forwardRef, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Product } from '../types';
import { AISLES } from '../components/sell/aisles';
import { FACING_GAP, SHELF_DEPTH, SHELF_HEIGHT, SHELF_LEVELS, SHELVES, ShelfDef, planShelf } from './layout';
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
  const back = useMemo(() => new THREE.MeshStandardMaterial({ color: accent, roughness: 0.9 }), [accent]);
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
      {/* Letrero de la categoría */}
      <mesh position={[0, SHELF_HEIGHT + 0.16, SHELF_DEPTH / 2 - 0.05]}>
        <planeGeometry args={[Math.min(W, 2.2), 0.42]} />
        <meshStandardMaterial map={sign} />
      </mesh>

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
