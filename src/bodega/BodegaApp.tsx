import React, { useCallback, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { MousePointerClick, Move, ScanBarcode, ArrowLeft } from 'lucide-react';
import { INITIAL_PRODUCTS } from '../data/mockData';
import { Store } from './Store';
import { Street } from './Street';
import { Decor } from './Decor';
import { Cashier } from './Cashier';
import { Shelves } from './Shelves';
import { Player, PlayerHandle } from './Player';
import { HeldProduct } from './HeldProduct';
import { InspectPanel } from './InspectPanel';
import { ROOM } from './layout';

type Mode = 'paused' | 'walking' | 'inspecting';

const STORE_NAME = 'Minimarket Don Pepe';
const SKY = '#D6DBDF';
const isTouchOnly = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;

/**
 * Bodega 3D de prueba: se recorre en primera persona y cada producto muestra su
 * código de barras para escanearlo con StockSmart desde el celular.
 * Usa los productos de la demo (ficticios), no los de una cuenta.
 */
export const BodegaApp: React.FC = () => {
  const products = INITIAL_PRODUCTS;
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const [mode, setMode] = useState<Mode>('paused');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  // Sin bloqueo del mouse: se mira arrastrando
  const [freeMode, setFreeMode] = useState(false);
  const [selected, setSelected] = useState<{ id: string; from: THREE.Vector3 } | null>(null);
  const player = useRef<PlayerHandle>(null);
  const targets = useRef<THREE.Group>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const onLockChange = useCallback((locked: boolean, free: boolean) => {
    setFreeMode(free);
    if (locked) setMode('walking');
    // Salir con Esc mientras camina = pausa (al ver un producto el modo ya cambió antes)
    else if (modeRef.current === 'walking') setMode('paused');
  }, []);

  const onPick = useCallback((id: string, from: THREE.Vector3) => {
    setSelected({ id, from });
    // Se anota ya, porque soltar el mouse avisa enseguida y no debe pasar a "pausa"
    modeRef.current = 'inspecting';
    setMode('inspecting');
    player.current?.unlock();
  }, []);

  const enter = () => player.current?.lock();
  const closeInspect = () => {
    setSelected(null);
    setMode('paused');
  };
  const continueWalking = () => {
    setSelected(null);
    setMode('paused');
    player.current?.lock();
  };

  const hovered = hoveredId ? byId.get(hoveredId) : undefined;
  const selectedProduct = selected ? byId.get(selected.id) : undefined;

  return (
    <div
      className={`fixed inset-0 bg-[#D6DBDF] select-none ${
        mode === 'walking' && freeMode ? (hoveredId ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing') : ''
      }`}
    >
      <Canvas camera={{ fov: 70, near: 0.03, far: 120 }} dpr={[1, 2]} gl={{ antialias: true }}>
        {/* Cielo gris "panza de burro" de Lima; la niebla esconde el final de la calle */}
        <color attach="background" args={[SKY]} />
        <fog attach="fog" args={[SKY, 22, 62]} />
        <hemisphereLight args={['#FFFFFF', '#C8B89A', 1.1]} />
        <ambientLight intensity={0.35} />
        <directionalLight position={[4, 9, 12]} intensity={1.1} />
        {[-3, 0, 3].map((z) => (
          <pointLight key={z} position={[0, ROOM.height - 0.3, z]} intensity={4} distance={9} decay={1.6} color="#FFF6E3" />
        ))}

        <Street />
        <Store storeName={STORE_NAME} />
        <Decor products={products} />
        <Cashier />
        <Shelves ref={targets} products={products} hoveredId={mode === 'walking' ? hoveredId : null} selectedId={selected?.id ?? null} />
        {selectedProduct && selected && <HeldProduct key={selected.id} product={selectedProduct} from={selected.from} />}

        <Player ref={player} targets={targets} onHover={setHoveredId} onPick={onPick} onLockChange={onLockChange} />
      </Canvas>

      {/* Mira y nombre de lo que se está mirando */}
      {mode === 'walking' && (
        <>
          {!freeMode && <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" aria-hidden="true">
            <div className={`w-3 h-3 rounded-full border-2 ${hovered ? 'border-ambar bg-ambar/40 scale-150' : 'border-white/90'} transition`} />
          </div>}
          {hovered && (
            <div className="pointer-events-none absolute left-1/2 top-[calc(50%+28px)] -translate-x-1/2 px-4 py-2 rounded-2xl bg-espresso/90 text-crema text-base font-bold whitespace-nowrap">
              {hovered.name} · <span className="text-ambar">clic para ver el código</span>
            </div>
          )}
          <div className="pointer-events-none absolute top-4 left-4 px-3 py-2 rounded-xl bg-espresso/80 text-crema text-[14px] font-bold">
            {freeMode ? 'Arrastra para mirar · WASD o flechas: caminar · clic en un producto · Esc: pausa' : 'WASD o flechas: caminar · Shift: rápido · Esc: pausa'}
          </div>
        </>
      )}

      {mode === 'inspecting' && selectedProduct && (
        <InspectPanel product={selectedProduct} onClose={closeInspect} onContinue={continueWalking} />
      )}

      {mode === 'paused' && (
        <div className="absolute inset-0 bg-espresso/55 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-crema text-espresso rounded-3xl shadow-2xl max-w-lg w-full p-7 space-y-5">
            <div>
              <p className="font-hand text-2xl text-caramelo-texto leading-none">StockSmart</p>
              <h1 className="font-display text-4xl leading-tight">Bodega de prueba</h1>
              <p className="text-base text-slate-700 mt-1">
                Recorre la bodega, elige un producto y escanea su código con StockSmart desde tu celular.
              </p>
            </div>

            <ul className="space-y-2.5 text-[15px]">
              <li className="flex items-center gap-3">
                <Move className="w-6 h-6 text-cacao shrink-0" aria-hidden="true" />
                <span><strong>W A S D</strong> o las flechas para caminar; el mouse para mirar.</span>
              </li>
              <li className="flex items-center gap-3">
                <MousePointerClick className="w-6 h-6 text-cacao shrink-0" aria-hidden="true" />
                <span>Apunta a un producto o a su precio y haz <strong>clic</strong> para verlo de cerca.</span>
              </li>
              <li className="flex items-center gap-3">
                <ScanBarcode className="w-6 h-6 text-cacao shrink-0" aria-hidden="true" />
                <span>Escanea el código que aparece con la cámara de StockSmart.</span>
              </li>
            </ul>

            {isTouchOnly() ? (
              <p className="p-3 rounded-2xl bg-amber-100 text-amber-900 font-bold text-[15px]">
                Ábrela en una computadora con teclado y mouse. El celular se usa para escanear la pantalla.
              </p>
            ) : (
              <button
                onClick={enter}
                autoFocus
                className="w-full min-h-[56px] rounded-2xl bg-ambar hover:bg-ambar-hover text-espresso text-lg font-black"
              >
                Entrar a la bodega
              </button>
            )}

            <div className="flex items-center justify-between gap-3 text-[14px]">
              <a href="/" className="inline-flex items-center gap-1 font-bold text-cacao hover:underline min-h-[44px]">
                <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Volver a StockSmart
              </a>
              <span className="text-slate-600">Productos de demostración (ficticios)</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
