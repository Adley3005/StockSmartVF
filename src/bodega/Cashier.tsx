import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { CASHIER } from './layout';
import { BRAND, signTexture } from './labels';

/**
 * Don Pepe, el cajero (personaje ficticio de la demo). Figura low-poly detrás del
 * mostrador: respira, sigue con la mirada a quien entra, saluda cuando te acercas
 * y muestra un globo de diálogo.
 */

const GREET_DISTANCE = 3.2;
const WAVE_SECONDS = 2.2;

const mat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true });
const sphere = new THREE.IcosahedronGeometry(1, 2);
const limb = new THREE.CapsuleGeometry(1, 1, 4, 8);

/** Globo de diálogo dibujado con canvas. */
function bubbleTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 220;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = BRAND.espresso;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(8, 8, 752, 160, 40);
  ctx.fill();
  ctx.stroke();
  // Colita del globo
  ctx.beginPath();
  ctx.moveTo(340, 164);
  ctx.lineTo(384, 214);
  ctx.lineTo(420, 164);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(344, 156, 72, 14);
  ctx.fillStyle = BRAND.espresso;
  let size = 54;
  ctx.font = `700 ${size}px "DM Sans", system-ui, sans-serif`;
  while (ctx.measureText(text).width > 700 && size > 20) {
    size -= 2;
    ctx.font = `700 ${size}px "DM Sans", system-ui, sans-serif`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 384, 90);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const Cashier: React.FC = () => {
  const { camera } = useThree();
  const m = useMemo(
    () => ({
      skin: mat('#C68B5E'),
      hair: mat('#6E6A66'),
      dark: mat('#2A211B'),
      polo: mat('#EFE6D2'),
      apron: mat(BRAND.ambar),
      pants: mat('#2F3B4C'),
      shoes: mat('#3A2A20'),
      white: mat('#FFFFFF')
    }),
    []
  );
  const nameTag = useMemo(() => signTexture('DON PEPE', '', BRAND.ambar, BRAND.espresso, 512, 160), []);
  const bubble = useMemo(() => bubbleTexture('¡Buenas, vecino! ¿Qué va a llevar?'), []);

  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  const speech = useRef<THREE.Sprite>(null);
  const wave = useRef({ until: 0, wasNear: false });
  const look = useRef(0);

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    // Respira
    if (body.current) body.current.scale.y = 1 + Math.sin(t * 1.6) * 0.012;

    // Hacia dónde está la persona, en el marco de Don Pepe (que mira a −z)
    const dx = camera.position.x - CASHIER.x;
    const dz = camera.position.z - CASHIER.z;
    const dist = Math.hypot(dx, dz);
    const target = Math.max(-1.1, Math.min(1.1, Math.atan2(-dx, -dz)));
    look.current += (target - look.current) * Math.min(1, delta * 4);
    if (head.current) {
      head.current.rotation.y = look.current;
      head.current.rotation.x = Math.sin(t * 0.7) * 0.03;
    }

    // Saluda al acercarse (una vez por visita)
    const near = dist < GREET_DISTANCE;
    if (near && !wave.current.wasNear) wave.current.until = t + WAVE_SECONDS;
    wave.current.wasNear = near;
    if (rightArm.current) {
      const waving = t < wave.current.until;
      const raise = waving ? 2.5 : 0.12;
      rightArm.current.rotation.z += (raise - rightArm.current.rotation.z) * Math.min(1, delta * 6);
      rightArm.current.rotation.x = waving ? Math.sin(t * 9) * 0.35 : 0;
    }
    if (speech.current) {
      const mat = speech.current.material as THREE.SpriteMaterial;
      mat.opacity += ((near ? 1 : 0) - mat.opacity) * Math.min(1, delta * 5);
      speech.current.visible = mat.opacity > 0.02;
    }
  });

  return (
    <group position={[CASHIER.x, 0, CASHIER.z]} rotation-y={Math.PI}>
      <group ref={body}>
        {/* Piernas y zapatos */}
        {[-0.1, 0.1].map((x) => (
          <group key={x}>
            <mesh geometry={limb} material={m.pants} position={[x, 0.45, 0]} scale={[0.08, 0.3, 0.08]} />
            <mesh geometry={sphere} material={m.shoes} position={[x, 0.05, 0.05]} scale={[0.07, 0.05, 0.12]} />
          </group>
        ))}
        {/* Tronco con polo y mandil */}
        <mesh geometry={limb} material={m.polo} position={[0, 1.13, 0]} scale={[0.21, 0.2, 0.15]} />
        {/* Mandil ámbar con tirantes (plano, para que no se confunda con la piel) */}
        <mesh material={m.apron} position={[0, 0.98, 0.155]}>
          <boxGeometry args={[0.3, 0.44, 0.02]} />
        </mesh>
        {[-0.1, 0.1].map((x) => (
          <mesh key={x} material={m.apron} position={[x, 1.3, 0.145]} rotation-z={x > 0 ? -0.25 : 0.25}>
            <boxGeometry args={[0.035, 0.2, 0.015]} />
          </mesh>
        ))}
        <mesh position={[0.07, 1.17, 0.167]}>
          <planeGeometry args={[0.12, 0.04]} />
          <meshStandardMaterial map={nameTag} />
        </mesh>
        {/* Brazo izquierdo apoyado; el derecho saluda */}
        <group position={[-0.25, 1.36, 0]} rotation-z={-0.12}>
          <mesh geometry={limb} material={m.polo} position={[0, -0.12, 0]} scale={[0.065, 0.08, 0.065]} />
          <mesh geometry={limb} material={m.skin} position={[0, -0.33, 0.02]} scale={[0.05, 0.11, 0.05]} />
          <mesh geometry={sphere} material={m.skin} position={[0, -0.48, 0.03]} scale={0.055} />
        </group>
        <group ref={rightArm} position={[0.25, 1.36, 0]}>
          <mesh geometry={limb} material={m.polo} position={[0, -0.12, 0]} scale={[0.065, 0.08, 0.065]} />
          <mesh geometry={limb} material={m.skin} position={[0, -0.33, 0.02]} scale={[0.05, 0.11, 0.05]} />
          <mesh geometry={sphere} material={m.skin} position={[0, -0.48, 0.03]} scale={0.055} />
        </group>
        {/* Cuello y cabeza */}
        <mesh geometry={limb} material={m.skin} position={[0, 1.42, 0]} scale={[0.055, 0.03, 0.055]} />
        <group ref={head} position={[0, 1.57, 0]}>
          <mesh geometry={sphere} material={m.skin} scale={[0.12, 0.14, 0.13]} />
          {/* Pelo canoso a los costados y atrás */}
          <mesh geometry={sphere} material={m.hair} position={[0, 0.04, -0.02]} scale={[0.125, 0.12, 0.125]} />
          <mesh geometry={sphere} material={m.skin} position={[0, 0.01, 0.035]} scale={[0.118, 0.13, 0.11]} />
          {/* Ojos, cejas, nariz, bigote y orejas */}
          {[-0.045, 0.045].map((x) => (
            <group key={x}>
              <mesh geometry={sphere} material={m.white} position={[x, 0.02, 0.115]} scale={0.018} />
              <mesh geometry={sphere} material={m.dark} position={[x, 0.02, 0.13]} scale={0.009} />
              <mesh geometry={sphere} material={m.hair} position={[x, 0.055, 0.118]} scale={[0.028, 0.008, 0.01]} />
              <mesh geometry={sphere} material={m.skin} position={[x * 2.6, 0, 0]} scale={[0.02, 0.035, 0.025]} />
            </group>
          ))}
          <mesh geometry={sphere} material={m.skin} position={[0, -0.015, 0.135]} scale={[0.022, 0.03, 0.025]} />
          <mesh geometry={sphere} material={m.hair} position={[0, -0.055, 0.12]} scale={[0.06, 0.016, 0.02]} />
        </group>
      </group>

      {/* Globo de diálogo (siempre mira a la cámara) */}
      <sprite ref={speech} position={[0, 2.08, 0]} scale={[1.05, 0.3, 1]}>
        <spriteMaterial map={bubble} transparent opacity={0} depthWrite={false} />
      </sprite>
    </group>
  );
};
