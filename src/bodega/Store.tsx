import React, { useMemo } from 'react';
import * as THREE from 'three';
import { COUNTER, DOOR_HALF_WIDTH, ROOM, STREET_MAX_Z } from './layout';
import { BRAND, awningTexture, floorTexture, signTexture } from './labels';

/** Inclinación del toldo (radianes desde la horizontal). */
const AWNING_SLOPE = 0.3;

/**
 * El local: piso, paredes con la puerta al frente, techo con fluorescentes,
 * toldo de rayas con el letrero y el mostrador con la caja. Todo low-poly.
 */
export const Store: React.FC<{ storeName: string }> = ({ storeName }) => {
  const width = ROOM.maxX - ROOM.minX;
  const depth = ROOM.maxZ - ROOM.minZ;
  const H = ROOM.height;
  const cx = (ROOM.minX + ROOM.maxX) / 2;
  const cz = (ROOM.minZ + ROOM.maxZ) / 2;

  const tex = useMemo(
    () => ({
      floor: floorTexture(),
      awning: awningTexture(),
      sign: signTexture(storeName.toUpperCase(), 'Bodega de prueba · StockSmart', BRAND.espresso, BRAND.crema),
      caja: signTexture('CAJA', '', BRAND.ambar, BRAND.espresso, 512, 160)
    }),
    [storeName]
  );

  const wallMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#F3E9D6', roughness: 0.95 }), []);
  const trimMat = useMemo(() => new THREE.MeshStandardMaterial({ color: BRAND.cacao, roughness: 0.7 }), []);
  const frontSegment = (ROOM.maxX - DOOR_HALF_WIDTH) as number;

  return (
    <group>
      {/* Piso de mayólica */}
      <mesh rotation-x={-Math.PI / 2} position={[cx, 0, cz]} receiveShadow>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial map={tex.floor} roughness={0.8} />
      </mesh>
      {/* Vereda */}
      <mesh rotation-x={-Math.PI / 2} position={[cx, -0.005, (ROOM.maxZ + STREET_MAX_Z + 3) / 2]}>
        <planeGeometry args={[width + 6, STREET_MAX_Z + 3 - ROOM.maxZ]} />
        <meshStandardMaterial color="#B9B2A6" roughness={1} />
      </mesh>
      {/* Pista */}
      <mesh rotation-x={-Math.PI / 2} position={[cx, -0.01, STREET_MAX_Z + 8]}>
        <planeGeometry args={[60, 10]} />
        <meshStandardMaterial color="#5E5A55" roughness={1} />
      </mesh>

      {/* Paredes: fondo, costados y techo */}
      <mesh position={[cx, H / 2, ROOM.minZ - 0.05]} material={wallMat}>
        <boxGeometry args={[width + 0.2, H, 0.1]} />
      </mesh>
      <mesh position={[ROOM.minX - 0.05, H / 2, cz]} material={wallMat}>
        <boxGeometry args={[0.1, H, depth]} />
      </mesh>
      <mesh position={[ROOM.maxX + 0.05, H / 2, cz]} material={wallMat}>
        <boxGeometry args={[0.1, H, depth]} />
      </mesh>
      <mesh position={[cx, H + 0.05, cz]}>
        <boxGeometry args={[width + 0.2, 0.1, depth]} />
        <meshStandardMaterial color="#FBF7EE" />
      </mesh>
      {/* Zócalo */}
      <mesh position={[cx, 0.06, ROOM.minZ + 0.01]} material={trimMat}>
        <boxGeometry args={[width, 0.12, 0.02]} />
      </mesh>

      {/* Frente con la puerta */}
      <mesh position={[-(DOOR_HALF_WIDTH + frontSegment / 2), H / 2, ROOM.maxZ]} material={wallMat}>
        <boxGeometry args={[frontSegment, H, 0.2]} />
      </mesh>
      <mesh position={[DOOR_HALF_WIDTH + frontSegment / 2, H / 2, ROOM.maxZ]} material={wallMat}>
        <boxGeometry args={[frontSegment, H, 0.2]} />
      </mesh>
      <mesh position={[0, 2.55 + (H - 2.55) / 2, ROOM.maxZ]} material={wallMat}>
        <boxGeometry args={[DOOR_HALF_WIDTH * 2, H - 2.55, 0.2]} />
      </mesh>
      {/* Marco de la puerta */}
      {[-DOOR_HALF_WIDTH, DOOR_HALF_WIDTH].map((x) => (
        <mesh key={x} position={[x, 1.28, ROOM.maxZ + 0.11]} material={trimMat}>
          <boxGeometry args={[0.08, 2.55, 0.04]} />
        </mesh>
      ))}

      {/* Letrero sobre el toldo */}
      <mesh position={[0, H + 0.45, ROOM.maxZ + 0.12]}>
        <planeGeometry args={[6.4, 1.6]} />
        <meshStandardMaterial map={tex.sign} />
      </mesh>

      {/* Toldo de rayas, inclinado hacia la vereda */}
      {/* Baja desde la pared (y 2.75) hacia la vereda: el borde de adelante queda a ~2.3 m */}
      <mesh position={[0, 2.52, ROOM.maxZ + 0.82]} rotation-x={-(Math.PI / 2 - AWNING_SLOPE)}>
        <planeGeometry args={[width + 0.4, 1.6]} />
        <meshStandardMaterial map={tex.awning} side={THREE.DoubleSide} />
      </mesh>
      {/* Faldón del toldo */}
      <mesh position={[0, 2.2, ROOM.maxZ + 1.6]}>
        <boxGeometry args={[width + 0.4, 0.22, 0.03]} />
        <meshStandardMaterial color={BRAND.ambar} />
      </mesh>

      {/* Fluorescentes */}
      {[-2.2, 0, 2.2].flatMap((x) =>
        [-3, 0, 3].map((z) => (
          <mesh key={`${x},${z}`} position={[x, H - 0.03, z]}>
            <boxGeometry args={[1.2, 0.04, 0.16]} />
            <meshStandardMaterial color="#FFFFFF" emissive="#FFFBEF" emissiveIntensity={1.2} />
          </mesh>
        ))
      )}

      {/* Mostrador con la caja */}
      <group position={[COUNTER.x, 0, COUNTER.z]}>
        <mesh position={[0, COUNTER.height / 2, 0]}>
          <boxGeometry args={[COUNTER.width, COUNTER.height, COUNTER.depth]} />
          <meshStandardMaterial color={BRAND.caramelo} roughness={0.6} />
        </mesh>
        <mesh position={[0, COUNTER.height + 0.02, 0]}>
          <boxGeometry args={[COUNTER.width + 0.06, 0.04, COUNTER.depth + 0.06]} />
          <meshStandardMaterial color={BRAND.espresso} roughness={0.4} />
        </mesh>
        {/* Caja registradora */}
        <mesh position={[0.5, COUNTER.height + 0.15, 0]}>
          <boxGeometry args={[0.4, 0.22, 0.35]} />
          <meshStandardMaterial color="#2B2B2B" />
        </mesh>
        <mesh position={[0, COUNTER.height / 2, COUNTER.depth / 2 + 0.006]}>
          <planeGeometry args={[0.9, 0.28]} />
          <meshStandardMaterial map={tex.caja} />
        </mesh>
      </group>
    </group>
  );
};
