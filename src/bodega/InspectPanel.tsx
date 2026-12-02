import React, { useEffect, useMemo } from 'react';
import { X, Smartphone } from 'lucide-react';
import { Product } from '../types';
import { formatCurrency, formatUnitPlural, getStockStatus } from '../utils/helpers';
import { makeBarcodeCanvas } from './labels';

interface InspectPanelProps {
  product: Product;
  onClose: () => void;
  onContinue: () => void;
}

/**
 * Panel con el código de barras grande, en blanco y negro y con su zona en blanco,
 * para escanearlo desde la pantalla con la cámara de StockSmart en el celular.
 */
export const InspectPanel: React.FC<InspectPanelProps> = ({ product, onClose, onContinue }) => {
  const barcodeUrl = useMemo(() => makeBarcodeCanvas(product.barcode, 4, 170).toDataURL('image/png'), [product.barcode]);
  const status = getStockStatus(product);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <aside
      className="absolute top-4 right-4 bottom-4 w-[520px] max-w-[calc(100vw-2rem)] bg-crema text-espresso rounded-3xl shadow-2xl p-6 flex flex-col gap-4 overflow-y-auto"
      aria-labelledby="inspect-title"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[15px] font-bold text-caramelo-texto">{product.category}</p>
          <h2 id="inspect-title" className="font-display text-3xl leading-tight">
            {product.name}
          </h2>
        </div>
        <button
          onClick={onClose}
          aria-label="Cerrar"
          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center hover:bg-espresso/10"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      <div className="flex items-baseline gap-3 flex-wrap">
        <span className="font-display text-4xl">{formatCurrency(product.price)}</span>
        <span
          className={`text-[15px] font-bold px-2.5 py-1 rounded-lg ${
            status === 'Agotado' ? 'bg-red-100 text-red-800' : status === 'Bajo' ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
          }`}
        >
          {status === 'Agotado' ? 'Agotado en la demo' : `${formatUnitPlural(product.stock, product.unit)} en la demo`}
        </span>
      </div>

      {/* Fondo blanco y margen amplio: la cámara necesita contraste y zona en blanco */}
      <div className="bg-white rounded-2xl p-5 flex justify-center">
        <img src={barcodeUrl} alt={`Código de barras ${product.barcode}`} className="w-full max-w-[468px] [image-rendering:pixelated]" />
      </div>
      <p className="text-center font-mono text-xl tracking-widest">{product.barcode}</p>

      <div className="bg-white/70 rounded-2xl p-4 flex gap-3 text-[15px] leading-snug">
        <Smartphone className="w-6 h-6 shrink-0 text-cacao" aria-hidden="true" />
        <p>
          En tu celular abre StockSmart → <strong>Vender</strong> → <strong>escáner</strong> y apunta la cámara a este código.
          Acerca el celular hasta que el código ocupe casi todo el recuadro.
        </p>
      </div>

      <div className="mt-auto flex gap-2">
        <button
          onClick={onContinue}
          className="flex-1 min-h-[52px] rounded-2xl bg-ambar hover:bg-ambar-hover text-espresso text-base font-black"
        >
          Seguir recorriendo
        </button>
      </div>
      <p className="text-[13px] text-slate-600 text-center">Esc: cerrar · Datos de demostración (ficticios)</p>
    </aside>
  );
};
