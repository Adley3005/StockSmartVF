import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Product } from '../types';
import { formatCurrency } from '../utils/helpers';
import { COUNTER, DECOR, ROOM } from './layout';
import { BRAND, chalkboardTexture, clockFaceTexture, signTexture } from './labels';

/**
 * Decoración del minimarket: banderines, ventilador, reloj con la hora de Lima,
 * pizarra de ofertas, letrero de pagos, planta, costales, felpudo y canasta de pan.
 */

const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...extra });
const box = new THREE.BoxGeometry(1, 1, 1);
const ball = new THREE.IcosahedronGeometry(1, 1);

// ---------------------------------------------------------------- Banderines

const FLAG_COLORS = [BRAND.ambar, BRAND.rojo, BRAND.verde, BRAND.crema, '#2F6DB5'];

/** Tiras de banderines de lado a lado del techo, con una caída suave. Un solo InstancedMesh. */
const Bunting: React.FC = () => {
  const { geometry, count, matrices, colors } = useMemo(() => {
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.09, 0, 0, 0.09, 0, 0, 0, -0.2, 0], 3));
    tri.computeVertexNormals();
    const lines = [2.3, -0.4, -3.1];
    const perLine = 34;
    const m: THREE.Matrix4[] = [];
    const c: THREE.Color[] = [];
    const span = ROOM.maxX - ROOM.minX - 0.2;
    lines.forEach((z, li) => {
      for (let i = 0; i < perLine; i++) {
        const t = (i + 0.5) / perLine;
        const x = ROOM.minX + 0.1 + t * span;
        const y = ROOM.height - 0.12 - Math.sin(t * Math.PI) * 0.32; // caída de la cuerda
        m.push(new THREE.Matrix4().makeTranslation(x, y, z));
        c.push(new THREE.Color(FLAG_COLORS[(i + li) % FLAG_COLORS.length]));
      }
    });
    return { geometry: tri, count: m.length, matrices: m, colors: c };
  }, []);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }), []);
  const ref = useRef<THREE.InstancedMesh>(null);
  // Posición y color de cada banderín, una vez al montar
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    matrices.forEach((mx, i) => {
      mesh.setMatrixAt(i, mx);
      mesh.setColorAt(i, colors[i]);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [matrices, colors]);
  return <instancedMesh ref={ref} args={[geometry, material, count]} />;
};

// ---------------------------------------------------------------- Ventilador

const CeilingFan: React.FC<{ x: number; z: number }> = ({ x, z }) => {
  const blades = useRef<THREE.Group>(null);
  const metal = useMemo(() => mat('#E9E4DA', { metalness: 0.3 }), []);
  const wood = useMemo(() => mat('#8A5A3B'), []);
  useFrame((_, d) => {
    if (blades.current) blades.current.rotation.y += d * 3.2;
  });
  return (
    <group position={[x, ROOM.height, z]}>
      <mesh geometry={box} material={metal} position={[0, -0.18, 0]} scale={[0.03, 0.36, 0.03]} />
      <mesh geometry={ball} material={metal} position={[0, -0.4, 0]} scale={[0.12, 0.07, 0.12]} />
      <group ref={blades} position={[0, -0.42, 0]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} geometry={box} material={wood} rotation-y={(i * Math.PI) / 2} position={[Math.cos((i * Math.PI) / 2) * 0.42, 0, -Math.sin((i * Math.PI) / 2) * 0.42]} scale={[0.6, 0.015, 0.13]} />
        ))}
      </group>
    </group>
  );
};

// ---------------------------------------------------------------- Reloj

/** Reloj de pared con la hora de Lima (UTC−5 todo el año, sin horario de verano). */
const WallClock: React.FC<{ x: number; y: number; z: number }> = ({ x, y, z }) => {
  const face = useMemo(() => clockFaceTexture(), []);
  const hour = useRef<THREE.Mesh>(null);
  const minute = useRef<THREE.Mesh>(null);
  const second = useRef<THREE.Mesh>(null);
  const dark = useMemo(() => mat(BRAND.espresso), []);
  const red = useMemo(() => mat(BRAND.rojo), []);
  useFrame(() => {
    const now = new Date();
    const s = now.getUTCSeconds() + now.getUTCMilliseconds() / 1000;
    const m = now.getUTCMinutes() + s / 60;
    const h = (((now.getUTCHours() - 5 + 24) % 24) % 12) + m / 60;
    if (hour.current) hour.current.rotation.z = -(h / 12) * Math.PI * 2;
    if (minute.current) minute.current.rotation.z = -(m / 60) * Math.PI * 2;
    if (second.current) second.current.rotation.z = -(s / 60) * Math.PI * 2;
  });
  // Aguja: geometría corrida para que gire desde un extremo
  const hand = (len: number, w: number) => {
    const g = new THREE.BoxGeometry(w, len, 0.01);
    g.translate(0, len / 2 - 0.02, 0);
    return g;
  };
  const hands = useMemo(() => ({ h: hand(0.11, 0.02), m: hand(0.16, 0.014), s: hand(0.17, 0.006) }), []);
  return (
    <group position={[x, y, z]}>
      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.24, 0.24, 0.04, 32]} />
        <meshStandardMaterial color={BRAND.cacao} />
      </mesh>
      <mesh position={[0, 0, 0.021]}>
        <circleGeometry args={[0.21, 32]} />
        <meshStandardMaterial map={face} />
      </mesh>
      <mesh ref={hour} geometry={hands.h} material={dark} position={[0, 0, 0.03]} />
      <mesh ref={minute} geometry={hands.m} material={dark} position={[0, 0, 0.035]} />
      <mesh ref={second} geometry={hands.s} material={red} position={[0, 0, 0.04]} />
    </group>
  );
};

// ---------------------------------------------------------------- Piezas sueltas

const Plant: React.FC = () => {
  const pot = useMemo(() => mat('#B5653F'), []);
  const leaf = useMemo(() => mat('#4F8A45'), []);
  const { x, z } = DECOR.plant;
  return (
    <group position={[x, 0, z]}>
      <mesh material={pot} position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.2, 0.15, 0.44, 10]} />
      </mesh>
      {Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2;
        return (
          <mesh key={i} material={leaf} position={[Math.cos(a) * 0.12, 0.75, Math.sin(a) * 0.12]} rotation={[Math.sin(a) * 0.5, a, Math.cos(a) * 0.5]}>
            <coneGeometry args={[0.07, 0.75, 4]} />
          </mesh>
        );
      })}
    </group>
  );
};

/** Costales de arroz y azúcar apoyados en el piso. */
const Sacks: React.FC = () => {
  const cloth = useMemo(() => mat('#E3D3B0'), []);
  const labels = useMemo(
    () => ['ARROZ', 'AZÚCAR'].map((t) => signTexture(t, '50 kg', '#E3D3B0', BRAND.rojo, 256, 160)),
    []
  );
  const { x, z } = DECOR.sacks;
  return (
    <group position={[x, 0, z]} rotation-y={Math.PI / 2}>
      {[-0.17, 0.2].map((dx, i) => (
        <group key={i} position={[dx, 0, 0]} rotation-y={i ? 0.25 : -0.15}>
          <mesh geometry={ball} material={cloth} position={[0, 0.3, 0]} scale={[0.19, 0.32, 0.15]} />
          <mesh position={[0, 0.32, 0.152]}>
            <planeGeometry args={[0.22, 0.14]} />
            <meshStandardMaterial map={labels[i]} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/** Canasta de pan y balanza sobre el mostrador. */
const CounterItems: React.FC = () => {
  const basket = useMemo(() => mat('#A8763E'), []);
  const bread = useMemo(() => mat('#D89B52'), []);
  const steel = useMemo(() => mat('#C9CDD2', { metalness: 0.6, roughness: 0.35 }), []);
  const top = COUNTER.height + 0.04;
  const left = COUNTER.x - COUNTER.width / 2;
  return (
    <group>
      <group position={[left + 0.35, top, COUNTER.z - 0.05]}>
        <mesh material={basket} position={[0, 0.06, 0]}>
          <cylinderGeometry args={[0.22, 0.17, 0.12, 12, 1, true]} />
        </mesh>
        <mesh material={basket} position={[0, 0.005, 0]}>
          <cylinderGeometry args={[0.17, 0.17, 0.01, 12]} />
        </mesh>
        {[[0, 0], [0.09, 0.06], [-0.09, 0.05], [0.05, -0.09], [-0.07, -0.08], [0.0, 0.1]].map(([bx, bz], i) => (
          <mesh key={i} geometry={ball} material={bread} position={[bx, 0.08 + (i % 2) * 0.03, bz]} scale={[0.065, 0.045, 0.05]} rotation-y={i} />
        ))}
      </group>
      {/* Balanza */}
      <group position={[left + 1.05, top, COUNTER.z - 0.1]}>
        <mesh geometry={box} material={steel} position={[0, 0.04, 0]} scale={[0.28, 0.08, 0.24]} />
        <mesh material={steel} position={[0, 0.1, 0]}>
          <cylinderGeometry args={[0.13, 0.13, 0.015, 20]} />
        </mesh>
        <mesh geometry={box} position={[0, 0.06, -0.125]} scale={[0.14, 0.05, 0.01]}>
          <meshStandardMaterial color="#1E2A22" emissive="#5BFF8A" emissiveIntensity={0.25} />
        </mesh>
      </group>
    </group>
  );
};

export const Decor: React.FC<{ products: Product[] }> = ({ products }) => {
  const offers = useMemo(
    () =>
      chalkboardTexture(
        'Ofertas de hoy',
        products
          .filter((p) => p.isTopSeller && p.stock > 0)
          .slice(0, 4)
          .map((p) => ({ text: p.name, price: formatCurrency(p.price) }))
      ),
    [products]
  );
  const payments = useMemo(() => signTexture('Paga con QR o efectivo', '¡Gracias, vecino!', BRAND.ambar, BRAND.espresso, 1024, 300), []);
  const mat_ = useMemo(() => signTexture('BIENVENIDO, VECINO', '', '#5B3A2A', BRAND.crema, 1024, 300), []);
  const inner = ROOM.maxZ - 0.11; // cara interior de la pared del frente

  return (
    <group>
      <Bunting />
      <CeilingFan x={0} z={1.5} />
      <WallClock x={0} y={2.62} z={ROOM.minZ + 0.03} />

      {/* Pizarra de ofertas: pared del frente, a la izquierda de la puerta */}
      <mesh position={[-2.55, 1.75, inner]} rotation-y={Math.PI}>
        <planeGeometry args={[1.5, 1.0]} />
        <meshStandardMaterial map={offers} />
      </mesh>
      {/* Letrero de pagos detrás de la caja */}
      <mesh position={[2.7, 2.35, inner]} rotation-y={Math.PI}>
        <planeGeometry args={[1.4, 0.41]} />
        <meshStandardMaterial map={payments} />
      </mesh>
      {/* Felpudo de la entrada */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.006, ROOM.maxZ - 0.55]}>
        <planeGeometry args={[1.7, 0.5]} />
        <meshStandardMaterial map={mat_} />
      </mesh>

      <Plant />
      <Sacks />
      <CounterItems />
    </group>
  );
};
