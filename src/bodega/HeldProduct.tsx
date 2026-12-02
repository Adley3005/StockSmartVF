import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Product } from '../types';
import { makeProductLook, ProductUnit } from './products3d';

const APPROACH_SECONDS = 0.45;
const DISTANCE = 0.6;
const SCALE = 1.5;

/**
 * El producto elegido sale de la repisa y se acerca a la cámara, girando despacio.
 * Se ubica a la izquierda del centro para no quedar tapado por el panel del código.
 */
export const HeldProduct: React.FC<{ product: Product; from: THREE.Vector3 }> = ({ product, from }) => {
  const { camera } = useThree();
  const look = useMemo(() => makeProductLook(product), [product]);
  const group = useRef<THREE.Group>(null);
  const t = useRef(0);
  const start = useRef(from.clone());
  const target = useRef(new THREE.Vector3());

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    t.current = Math.min(1, t.current + delta / APPROACH_SECONDS);
    const ease = 1 - Math.pow(1 - t.current, 3);

    // Frente a la cámara, un poco a la izquierda y abajo
    target.current
      .set(-0.16, -0.08 - (look.size.h * SCALE) / 2, -DISTANCE)
      .applyQuaternion(camera.quaternion)
      .add(camera.position);
    g.position.lerpVectors(start.current, target.current, ease);
    g.scale.setScalar(1 + (SCALE - 1) * ease);
    // Mira a la cámara y gira despacio para mostrar el empaque
    g.quaternion.copy(camera.quaternion);
    g.rotateY(Math.sin(performance.now() / 900) * 0.5 * ease);
  });

  return (
    <group ref={group}>
      <ProductUnit look={look} productId={product.id} />
    </group>
  );
};
