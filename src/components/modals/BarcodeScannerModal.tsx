import React, { useEffect, useRef, useState } from 'react';
import { findByBarcode } from '../../domain/barcode';
import { useBodega } from '../../context/BodegaContext';
import { Camera, X, ShoppingCart, Keyboard, Sparkles } from 'lucide-react';
import { formatCurrency, formatUnitPlural } from '../../utils/helpers';
import { useBarcodeScanner } from '../../hooks/useBarcodeScanner';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Escáner de códigos de barras con la cámara del celular.
 * Al leer un código busca el producto; si está, se agrega con un toque.
 * Siempre se puede escribir el código a mano (sin cámara o sin permiso).
 */
export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({ isOpen, onClose }) => {
  const { products, addToCart, showToast } = useBodega();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [code, setCode] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');

  // Acepta el código viejo de 12 dígitos y el EAN-13 que entrega la cámara
  const product = code ? findByBarcode(products, code) ?? null : null;
  // Se deja de usar la cámara mientras se muestra un resultado
  const scanner = useBarcodeScanner(videoRef, isOpen && code === null, (read) => {
    if (navigator.vibrate) navigator.vibrate(80);
    setCode(read.trim());
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const addAndContinue = () => {
    if (!product) return;
    addToCart(product, 1);
    showToast(`+1 ${product.name}`, 'success');
    setCode(null);
  };

  const submitManual = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = manualCode.replace(/\D/g, '');
    if (clean) {
      setCode(clean);
      setManualCode('');
    }
  };

  // Para presentar la demo: los productos de ejemplo tienen códigos inventados
  const tryDemoCode = () => {
    const withStock = products.filter((p) => p.stock > 0 && p.barcode);
    const pick = withStock[Math.floor(Math.random() * withStock.length)];
    if (pick) setCode(pick.barcode);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
      <div className="bg-slate-900 text-white w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl max-h-[94vh] overflow-y-auto p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl bg-ambar text-espresso flex items-center justify-center" aria-hidden="true">
              <Camera className="w-6 h-6" />
            </span>
            <h3 className="text-lg text-white">Escanear código</h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar escáner"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:bg-white/10"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Visor de cámara */}
        {code === null && (
          <div className="relative aspect-[4/3] w-full bg-black rounded-2xl overflow-hidden">
            <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" playsInline muted />
            {scanner.status === 'scanning' && (
              <>
                <div className="absolute inset-x-8 top-1/2 -translate-y-1/2 h-24 border-2 border-ambar rounded-xl pointer-events-none" aria-hidden="true" />
                <div className="absolute inset-x-10 h-0.5 bg-semaforo-rojo shadow-[0_0_10px_#C8372D] animate-laser pointer-events-none" aria-hidden="true" />
              </>
            )}
            <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent text-center">
              <p className="text-[15px] font-bold" role="status">
                {scanner.status === 'starting' && 'Abriendo la cámara…'}
                {scanner.status === 'scanning' && 'Apunta al código de barras'}
                {scanner.status === 'error' && 'Cámara no disponible'}
              </p>
            </div>
          </div>
        )}

        {scanner.status === 'error' && code === null && (
          <p className="p-3 rounded-xl bg-white/10 text-[15px] text-slate-100">{scanner.error}</p>
        )}

        {/* Resultado */}
        {code !== null && (
          <div className="space-y-3">
            {product ? (
              <div className="p-4 rounded-2xl bg-white text-slate-900 space-y-1">
                <p className="text-[13px] font-bold text-emerald-700">Encontrado · {code}</p>
                <p className="text-lg font-black leading-tight">{product.name}</p>
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-[14px] text-slate-600">
                    Quedan {formatUnitPlural(product.stock, product.unit)}
                  </span>
                  <span className="text-2xl font-black tabular-nums">{formatCurrency(product.price)}</span>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-white text-slate-900">
                <p className="text-[13px] font-bold text-red-700">Código {code}</p>
                <p className="text-base font-bold">Este código no está en tus productos.</p>
                <p className="text-[14px] text-slate-600">Puedes crearlo en Productos → Nuevo producto.</p>
              </div>
            )}

            {product && (
              <button
                onClick={addAndContinue}
                className="w-full min-h-[56px] rounded-2xl bg-ambar hover:bg-ambar-hover text-espresso text-base font-black flex items-center justify-center gap-2"
              >
                <ShoppingCart className="w-5 h-5" aria-hidden="true" />
                Agregar y seguir escaneando
              </button>
            )}
            <button
              onClick={() => setCode(null)}
              className="w-full min-h-[48px] rounded-2xl bg-white/10 hover:bg-white/15 text-white text-base font-bold"
            >
              {product ? 'No agregar, escanear otro' : 'Escanear otro'}
            </button>
          </div>
        )}

        {/* Escribir el código a mano */}
        {code === null && (
          <form onSubmit={submitManual} className="space-y-2">
            <label htmlFor="codigo-manual" className="flex items-center gap-2 text-[15px] font-bold text-slate-200">
              <Keyboard className="w-5 h-5" aria-hidden="true" />
              O escribe el código
            </label>
            <div className="flex gap-2">
              <input
                id="codigo-manual"
                inputMode="numeric"
                autoComplete="off"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="7750123000…"
                className="flex-1 min-w-0 min-h-[48px] px-3 rounded-xl bg-white text-slate-900 text-base font-mono outline-none border-2 border-transparent focus:border-ambar"
              />
              <button
                type="submit"
                className="min-h-[48px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white text-base font-bold"
              >
                Buscar
              </button>
            </div>
            <button
              type="button"
              onClick={tryDemoCode}
              className="w-full min-h-[44px] rounded-xl text-[14px] font-bold text-slate-300 hover:text-white flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Probar con un código de la demo
            </button>
            <p className="text-[13px] text-slate-400 text-center leading-snug">
              ¿Sin productos a mano? En una computadora abre <span className="font-mono text-slate-200">{location.host}/bodega.html</span> y escanea la pantalla.
            </p>
          </form>
        )}
      </div>
    </div>
  );
};
