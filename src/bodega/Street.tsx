import React, { useMemo } from 'react';
import * as THREE from 'three';
import { ROOM } from './layout';
import { DECOR } from './layout';
import { FAR_FACADE_Z, House, LAMP_POSTS, ROAD_FAR_Z, STREET, streetHouses, streetTrees } from './scenery';

/**
 * La calle: veredas con sardinel, pista, casas vecinas, árboles, arbustos y postes.
 * Todo low-poly y con materiales compartidos.
 */

const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...extra });

const M = {
  sidewalk: mat('#C9C3B8'),
  curb: mat('#A8A39A'),
  road: mat('#55524E'),
  line: mat('#E9E4D8'),
  ground: mat('#8F8A80'),
  window: mat('#33424F', { roughness: 0.3, metalness: 0.2 }),
  frame: mat('#F4EFE4'),
  door: mat('#6B4A33'),
  shutter: mat('#8E959B', { metalness: 0.4, roughness: 0.6 }),
  rebar: mat('#7A5A45', { metalness: 0.3 }),
  trunk: mat('#6B4F3A'),
  leaves: mat('#5E8C4A'),
  leavesDark: mat('#4C7A3E'),
  soil: mat('#5A4636'),
  planter: mat('#BDB4A6'),
  pole: mat('#5F6368', { metalness: 0.5, roughness: 0.5 }),
  lamp: mat('#FFF4D6', { emissive: new THREE.Color('#FFE9B0'), emissiveIntensity: 0.6 })
};

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  crown: new THREE.IcosahedronGeometry(1, 0),
  trunk: new THREE.CylinderGeometry(0.09, 0.13, 1, 7),
  pole: new THREE.CylinderGeometry(0.06, 0.08, 1, 8),
  rebar: new THREE.CylinderGeometry(0.012, 0.012, 1, 4)
};

/** Caja con su centro y tamaño (atajo para no repetir). */
const Box: React.FC<{ p: [number, number, number]; s: [number, number, number]; m: THREE.Material }> = ({ p, s, m }) => (
  <mesh geometry={G.box} material={m} position={p} scale={s} />
);

const HouseMesh: React.FC<{ h: House; wall: THREE.Material }> = ({ h, wall }) => {
  const f = h.facing;
  const front = h.facadeZ + f * 0.03; // lo que va pegado a la fachada
  const bodyZ = h.facadeZ - (f * h.depth) / 2;
  const floorH = h.floors === 2 ? h.height / 2 : h.height;
  const doorX = h.x - h.width * 0.22;
  const winX = h.x + h.width * 0.2;
  return (
    <group>
      <Box p={[h.x, h.height / 2, bodyZ]} s={[h.width, h.height, h.depth]} m={wall} />
      {/* Cornisa */}
      <Box p={[h.x, h.height + 0.08, h.facadeZ - f * 0.1]} s={[h.width + 0.05, 0.16, 0.3]} m={M.frame} />
      {h.shutter ? (
        <Box p={[h.x, 1.25, front]} s={[Math.min(3, h.width - 1), 2.5, 0.06]} m={M.shutter} />
      ) : (
        <>
          <Box p={[doorX, 1.05, front]} s={[0.95, 2.1, 0.06]} m={M.door} />
          <Box p={[winX, 1.5, front]} s={[1.5, 1.05, 0.05]} m={M.frame} />
          <Box p={[winX, 1.5, front + f * 0.02]} s={[1.35, 0.9, 0.05]} m={M.window} />
        </>
      )}
      {h.floors === 2 && (
        <>
          {/* Balcón y ventanas del segundo piso */}
          <Box p={[h.x, floorH + 0.05, h.facadeZ + f * 0.4]} s={[h.width * 0.7, 0.1, 0.8]} m={M.frame} />
          {[-0.22, 0.22].map((k) => (
            <group key={k}>
              <Box p={[h.x + k * h.width, floorH + 1.35, front]} s={[1.2, 1.1, 0.05]} m={M.frame} />
              <Box p={[h.x + k * h.width, floorH + 1.35, front + f * 0.02]} s={[1.05, 0.95, 0.05]} m={M.window} />
            </group>
          ))}
        </>
      )}
      {/* Segundo piso a medio construir: fierros en el techo */}
      {h.rebar &&
        [-0.4, -0.13, 0.13, 0.4].map((k) => (
          <mesh key={k} geometry={G.rebar} material={M.rebar} position={[h.x + k * h.width, h.height + 0.6, h.facadeZ - f * 0.25]} scale={[1, 1.2, 1]} />
        ))}
    </group>
  );
};

const Tree: React.FC<{ x: number; z: number; scale: number }> = ({ x, z, scale }) => (
  <group position={[x, 0, z]} scale={scale}>
    <Box p={[0, 0.02, 0]} s={[0.9, 0.04, 0.9]} m={M.soil} />
    <mesh geometry={G.trunk} material={M.trunk} position={[0, 1.2, 0]} scale={[1, 2.4, 1]} />
    <mesh geometry={G.crown} material={M.leaves} position={[0, 2.9, 0]} scale={[1.15, 1, 1.15]} />
    <mesh geometry={G.crown} material={M.leavesDark} position={[0.45, 2.55, 0.25]} scale={0.7} />
    <mesh geometry={G.crown} material={M.leaves} position={[-0.4, 2.6, -0.2]} scale={0.65} />
  </group>
);

/** Arbusto: tres bolas de hojas. */
export const Shrub: React.FC<{ x: number; z: number; y?: number; scale?: number }> = ({ x, z, y = 0, scale = 1 }) => (
  <group position={[x, y, z]} scale={scale}>
    <mesh geometry={G.crown} material={M.leaves} position={[0, 0.28, 0]} scale={0.32} />
    <mesh geometry={G.crown} material={M.leavesDark} position={[0.2, 0.22, 0.08]} scale={0.24} />
    <mesh geometry={G.crown} material={M.leaves} position={[-0.18, 0.2, -0.06]} scale={0.22} />
  </group>
);

const LampPost: React.FC<{ x: number; z: number }> = ({ x, z }) => (
  <group position={[x, 0, z]}>
    <mesh geometry={G.pole} material={M.pole} position={[0, 2.4, 0]} scale={[1, 4.8, 1]} />
    {/* El brazo y la luz van sobre la pista */}
    <Box p={[0, 4.75, 0.45]} s={[0.07, 0.07, 0.9]} m={M.pole} />
    <Box p={[0, 4.68, 0.85]} s={[0.3, 0.1, 0.45]} m={M.lamp} />
  </group>
);

export const Street: React.FC = () => {
  const houses = useMemo(() => streetHouses(), []);
  const trees = useMemo(() => streetTrees(), []);
  const walls = useMemo(() => new Map(houses.map((h) => [h.color, mat(h.color)])), [houses]);
  const L = STREET.halfLength;
  const curb = STREET.curbZ;

  return (
    <group>
      {/* Suelo lejano (debajo de todo) */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.03, 0]} material={M.ground}>
        <planeGeometry args={[400, 400]} />
      </mesh>
      {/* Vereda de la tienda y de las casas de los costados */}
      <Box p={[0, -0.01, (ROOM.maxZ + curb) / 2]} s={[L * 2, 0.02, curb - ROOM.maxZ]} m={M.sidewalk} />
      {/* Sardinel */}
      <Box p={[0, 0.02, curb]} s={[L * 2, 0.1, 0.18]} m={M.curb} />
      {/* Pista con línea partida al centro */}
      <Box p={[0, -0.06, (curb + ROAD_FAR_Z) / 2]} s={[L * 2, 0.02, ROAD_FAR_Z - curb]} m={M.road} />
      {Array.from({ length: 24 }, (_, i) => (
        <Box key={i} p={[-L + 2 + i * 4, -0.045, (curb + ROAD_FAR_Z) / 2]} s={[2, 0.01, 0.14]} m={M.line} />
      ))}
      {/* Vereda de enfrente */}
      <Box p={[0, -0.01, (ROAD_FAR_Z + FAR_FACADE_Z) / 2]} s={[L * 2, 0.02, FAR_FACADE_Z - ROAD_FAR_Z]} m={M.sidewalk} />
      <Box p={[0, 0.02, ROAD_FAR_Z]} s={[L * 2, 0.1, 0.18]} m={M.curb} />

      {houses.map((h, i) => (
        <HouseMesh key={i} h={h} wall={walls.get(h.color)!} />
      ))}
      {/* Arbustos al pie de algunas casas */}
      {houses
        .filter((_, i) => i % 3 === 1)
        .map((h, i) => (
          <Shrub key={`s${i}`} x={h.x + h.width * 0.35} z={h.facadeZ + h.facing * 0.45} scale={1.1} />
        ))}
      {trees.map((t, i) => (
        <Tree key={i} {...t} />
      ))}
      {LAMP_POSTS.map((l, i) => (
        <LampPost key={i} {...l} />
      ))}

      {/* Maceteros con arbustos a los lados de la entrada */}
      {DECOR.planters.map((p, i) => (
        <group key={i}>
          <Box p={[p.x, 0.22, p.z]} s={[p.size, 0.44, p.size]} m={M.planter} />
          <Box p={[p.x, 0.43, p.z]} s={[p.size - 0.08, 0.02, p.size - 0.08]} m={M.soil} />
          <Shrub x={p.x} z={p.z} y={0.42} scale={1.05} />
        </group>
      ))}
    </group>
  );
};
