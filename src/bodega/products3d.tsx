import React from 'react';
import * as THREE from 'three';
import type { ThreeElements } from '@react-three/fiber';
import { Product } from '../types';
import { ProductSize, productSize } from './layout';
import { packColor, productLabelTexture } from './labels';

/**
 * Geometrías compartidas por tipo de envase y materiales por producto
 * (una etiqueta por producto, compartida por todas sus unidades en la repisa).
 */

export interface ProductLook {
  size: ProductSize;
  materials: THREE.Material[];
  /** Material de la etiqueta: se ilumina cuando la mira la persona. */
  label: THREE.MeshStandardMaterial;
}

const geometries = new Map<string, THREE.BufferGeometry>();
function geometryFor(size: ProductSize): THREE.BufferGeometry {
  const key = `${size.shape}:${size.w}:${size.h}:${size.d}`;
  let g = geometries.get(key);
  if (!g) {
    if (size.shape === 'box') g = new THREE.BoxGeometry(size.w, size.h, size.d);
    else if (size.shape === 'can') g = new THREE.CylinderGeometry(size.w / 2, size.w / 2, size.h, 20);
    else g = new THREE.CylinderGeometry(size.w / 2, size.w / 2, size.h * 0.72, 20);
    geometries.set(key, g);
  }
  return g;
}
const neckGeometry = new THREE.CylinderGeometry(0.016, 0.042, 0.06, 14);
const capGeometry = new THREE.CylinderGeometry(0.017, 0.017, 0.022, 12);
const metal = new THREE.MeshStandardMaterial({ color: '#C9CDD2', metalness: 0.6, roughness: 0.35 });
const capMat = new THREE.MeshStandardMaterial({ color: '#E8E2D5', roughness: 0.5 });

export function makeProductLook(p: Product): ProductLook {
  const size = productSize(p.unit);
  const wrapAround = size.shape !== 'box';
  const label = new THREE.MeshStandardMaterial({
    map: productLabelTexture(p, wrapAround),
    roughness: 0.55,
    emissive: new THREE.Color('#FFE7A8'),
    emissiveIntensity: 0
  });
  const body = new THREE.MeshStandardMaterial({ color: packColor(p), roughness: 0.6 });
  // Caja: la etiqueta va en la cara del frente (+z). Cilindro: lado, tapa, base.
  const materials = size.shape === 'box' ? [body, body, body, body, label, body] : [label, metal, metal];
  return { size, materials, label };
}

/** Una unidad del producto, con la base en y = 0 y la etiqueta mirando a +z. */
export const ProductUnit: React.FC<{ look: ProductLook; productId: string } & ThreeElements['group']> = ({
  look,
  productId,
  ...props
}) => {
  const { size, materials } = look;
  const bodyH = size.shape === 'bottle' ? size.h * 0.72 : size.h;
  return (
    <group {...props}>
      <mesh
        geometry={geometryFor(size)}
        material={materials}
        position={[0, bodyH / 2, 0]}
        // Los cilindros envuelven la etiqueta: se giran para que una cara mire al frente
        rotation-y={size.shape === 'box' ? 0 : -Math.PI / 2}
        userData={{ productId }}
      />
      {size.shape === 'bottle' && (
        <>
          <mesh geometry={neckGeometry} material={capMat} position={[0, bodyH + 0.03, 0]} userData={{ productId }} />
          <mesh geometry={capGeometry} material={capMat} position={[0, bodyH + 0.07, 0]} userData={{ productId }} />
        </>
      )}
    </group>
  );
};
