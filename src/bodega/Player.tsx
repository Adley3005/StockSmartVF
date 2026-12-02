import React, { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { EYE_HEIGHT, START, colliders, moveWithCollisions } from './layout';

export interface PlayerHandle {
  /** Entra al recorrido (bloquea el mouse). Debe llamarse desde un clic. */
  lock: () => void;
  unlock: () => void;
  /** Vuelve a la vereda, mirando la tienda. */
  reset: () => void;
}

interface PlayerProps {
  /** Grupo con lo que se puede tocar (productos y cenefas). */
  targets: React.RefObject<THREE.Group | null>;
  onHover: (productId: string | null) => void;
  onPick: (productId: string, worldPos: THREE.Vector3) => void;
  /** `free` = sin bloqueo del mouse: se mira arrastrando y se elige con clic sobre el producto. */
  onLockChange: (active: boolean, free: boolean) => void;
}

const WALK_SPEED = 2.2; // m/s
const RUN_SPEED = 3.6;
const LOOK_SPEED = 0.0022;
const DRAG_LOOK_SPEED = 0.004;
/** Si el navegador no bloquea el mouse en este tiempo, se usa el modo arrastrar. */
const LOCK_TIMEOUT_MS = 600;
const REACH = 3.2; // hasta dónde alcanza la mano (m)
const KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft', 'ShiftRight']
};

const productIdOf = (obj: THREE.Object3D | null): string | null => {
  for (let o = obj; o; o = o.parent) if (o.userData?.productId) return o.userData.productId as string;
  return null;
};

/**
 * Primera persona con teclado y mouse (Pointer Lock).
 * Cada cuadro mira qué producto está al centro de la pantalla (la mira).
 */
export const Player = forwardRef<PlayerHandle, PlayerProps>(({ targets, onHover, onPick, onLockChange }, ref) => {
  const { camera, gl } = useThree();
  const pressed = useRef(new Set<string>());
  const look = useRef<{ yaw: number; pitch: number }>({ yaw: START.yaw, pitch: 0 });
  const pos = useRef<{ x: number; z: number }>({ x: START.x, z: START.z });
  const hovered = useRef<string | null>(null);
  const hit = useRef(new THREE.Vector3());
  const raycaster = useRef(new THREE.Raycaster());
  const boxes = useRef(colliders());
  const locked = () => document.pointerLockElement === gl.domElement;
  // Modo sin bloqueo (algunos navegadores o equipos no lo permiten)
  const free = useRef(false);
  const active = () => locked() || free.current;
  const mouse = useRef(new THREE.Vector2(0, 0));
  const drag = useRef<{ x: number; y: number; moved: number } | null>(null);
  const setFree = (on: boolean) => {
    free.current = on;
    onLockChange(on, on);
  };

  useImperativeHandle(ref, () => ({
    lock: () => {
      const fallback = () => {
        if (!locked() && !free.current) setFree(true);
      };
      try {
        const p = gl.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
        p?.catch?.(fallback);
      } catch {
        fallback();
      }
      window.setTimeout(fallback, LOCK_TIMEOUT_MS);
    },
    unlock: () => {
      if (locked()) document.exitPointerLock();
      if (free.current) setFree(false);
    },
    reset: () => {
      pos.current = { x: START.x, z: START.z };
      look.current = { yaw: START.yaw, pitch: 0 };
    }
  }));

  useEffect(() => {
    const turn = (dx: number, dy: number, speed: number) => {
      look.current.yaw -= dx * speed;
      look.current.pitch = Math.max(-1.35, Math.min(1.35, look.current.pitch - dy * speed));
    };
    const onMove = (e: MouseEvent) => {
      if (locked()) return turn(e.movementX, e.movementY, LOOK_SPEED);
      if (!free.current) return;
      const rect = gl.domElement.getBoundingClientRect();
      mouse.current.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      if (drag.current && e.buttons & 1) {
        drag.current.moved += Math.abs(e.movementX) + Math.abs(e.movementY);
        turn(e.movementX, e.movementY, DRAG_LOOK_SPEED);
      }
    };
    const onDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (locked()) {
        if (hovered.current) onPick(hovered.current, hit.current.clone());
        return;
      }
      // En modo arrastrar, solo cuenta lo que pasa sobre la escena (no sobre los paneles)
      if (free.current && e.target === gl.domElement) drag.current = { x: e.clientX, y: e.clientY, moved: 0 };
    };
    const onUp = (e: MouseEvent) => {
      const d = drag.current;
      drag.current = null;
      // Un clic sin arrastrar elige el producto que está bajo el puntero
      if (free.current && d && d.moved < 6 && e.button === 0 && hovered.current) onPick(hovered.current, hit.current.clone());
    };
    const onKeyDown = (e: KeyboardEvent) => {
      pressed.current.add(e.code);
      if (free.current && e.code === 'Escape') setFree(false);
      if (active() && Object.values(KEYS).flat().includes(e.code)) e.preventDefault();
    };
    const onKeyUp = (e: KeyboardEvent) => pressed.current.delete(e.code);
    const onLock = () => {
      if (!locked()) pressed.current.clear();
      if (locked()) free.current = false;
      onLockChange(locked(), false);
    };
    const onBlur = () => pressed.current.clear();

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('mouseup', onUp);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    document.addEventListener('pointerlockchange', onLock);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('mouseup', onUp);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('pointerlockchange', onLock);
      window.removeEventListener('blur', onBlur);
    };
    // gl.domElement no cambia durante la vida del Canvas
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onPick, onLockChange]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    const k = pressed.current;
    const is = (names: string[]) => names.some((n) => k.has(n));

    if (active()) {
      const f = (is(KEYS.forward) ? 1 : 0) - (is(KEYS.back) ? 1 : 0);
      const r = (is(KEYS.right) ? 1 : 0) - (is(KEYS.left) ? 1 : 0);
      if (f !== 0 || r !== 0) {
        const len = Math.hypot(f, r);
        const speed = (is(KEYS.run) ? RUN_SPEED : WALK_SPEED) * delta;
        const { yaw } = look.current;
        // Adelante es −z cuando yaw = 0
        const dx = ((-Math.sin(yaw) * f + Math.cos(yaw) * r) / len) * speed;
        const dz = ((-Math.cos(yaw) * f - Math.sin(yaw) * r) / len) * speed;
        pos.current = moveWithCollisions(pos.current, { x: dx, z: dz }, boxes.current);
      }
    }

    camera.position.set(pos.current.x, EYE_HEIGHT, pos.current.z);
    camera.rotation.set(look.current.pitch, look.current.yaw, 0, 'YXZ');

    // Qué hay en la mira
    let id: string | null = null;
    if (active() && targets.current) {
      // Con el mouse bloqueado se mira por la mira (centro); en modo arrastrar, bajo el puntero
      raycaster.current.setFromCamera(free.current ? mouse.current : new THREE.Vector2(0, 0), camera);
      raycaster.current.far = REACH;
      const first = raycaster.current.intersectObject(targets.current, true)[0];
      if (first) {
        id = productIdOf(first.object);
        hit.current.copy(first.point);
      }
    }
    if (id !== hovered.current) {
      hovered.current = id;
      onHover(id);
    }
  });

  return null;
});
Player.displayName = 'Player';
