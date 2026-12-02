import React, { useEffect, useState } from 'react';
import { useBodega } from '../../context/BodegaContext';
import { ClipboardCheck, Minus, Plus, X } from 'lucide-react';
import { formatUnitPlural, getTodayISO } from '../../utils/helpers';
import { LIMITS } from '../../domain/validation';
import { needsExpiryForCount } from '../../domain/stockCount';

interface QuickStockFixModalProps {
  productId: string;
  /** Unidades que la persona quería vender. */
  wanted: number;
  onClose: () => void;
}

/**
 * "Sí tengo, corregir": se abre desde el aviso del mostrador cuando el sistema dice
 * que no alcanza. Una sola pregunta: cuántas hay en el estante. Queda como ajuste
 * de conteo (con su registro) y la canasta se completa con lo que quería vender.
 */
export const QuickStockFixModal: React.FC<QuickStockFixModalProps> = ({ productId, wanted, onClose }) => {
  const { products, correctStockFromCounter } = useBodega();
  const product = products.find((p) => p.id === productId);
  const today = getTodayISO();

  const [count, setCount] = useState<number>(() => Math.min(LIMITS.maxUnits, Math.max(wanted, product?.stock ?? 0)));
  const [expiryDate, setExpiryDate] = useState<string>(() =>
    product?.expiryDate && product.expiryDate >= today ? product.expiryDate : ''
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!product) return null;

  const askExpiry = needsExpiryForCount(product, count);
  const setSafeCount = (n: number) => {
    setCount(Math.min(LIMITS.maxUnits, Math.max(0, n)));
    setError(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const result = correctStockFromCounter(product.id, count, expiryDate, wanted);
    if (result.ok) onClose();
    else setError(result.error ?? 'No se pudo guardar.');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSave}
        className="bg-white w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4 animate-slide-up"
        aria-labelledby="fix-stock-title"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl bg-ambar/20 text-cacao flex items-center justify-center shrink-0" aria-hidden="true">
              <ClipboardCheck className="w-6 h-6" />
            </span>
            <div>
              <h3 id="fix-stock-title" className="font-display text-xl text-slate-900 leading-tight">
                ¿Cuántas hay en el estante?
              </h3>
              <p className="text-[14px] text-slate-600 leading-snug">{product.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-[15px] text-slate-700">
          El sistema dice <strong>{formatUnitPlural(product.stock, product.unit)}</strong>. Cuenta lo que ves y escríbelo.
        </p>

        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setSafeCount(count - 1)}
            aria-label="Una menos"
            className="w-12 h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 flex items-center justify-center"
          >
            <Minus className="w-5 h-5" />
          </button>
          <input
            type="number"
            inputMode="numeric"
            min="0"
            max={LIMITS.maxUnits}
            value={count}
            onChange={(e) => setSafeCount(parseInt(e.target.value) || 0)}
            aria-label="Unidades en el estante"
            className="w-24 h-12 text-center font-mono font-black text-2xl rounded-2xl border-2 border-slate-300 focus:border-cacao outline-none"
          />
          <button
            type="button"
            onClick={() => setSafeCount(count + 1)}
            aria-label="Una más"
            className="w-12 h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 flex items-center justify-center"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>

        {askExpiry && (
          <label className="block space-y-1">
            <span className="block text-[14px] font-bold text-slate-800">¿Cuándo vencen? (mira el empaque)</span>
            <input
              type="date"
              required
              min={today}
              value={expiryDate}
              onChange={(e) => {
                setExpiryDate(e.target.value);
                setError(null);
              }}
              className="w-full min-h-[48px] px-3 rounded-2xl border-2 border-slate-300 focus:border-cacao outline-none text-base"
            />
          </label>
        )}

        {error && (
          <p role="alert" className="p-2.5 rounded-xl bg-red-50 border border-red-300 text-[14px] font-bold text-red-900">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="w-full min-h-[52px] rounded-2xl bg-ambar hover:bg-ambar-hover text-espresso text-base font-black"
        >
          {count > 0 && wanted > 0 ? `Guardar y vender ${Math.min(wanted, count)}` : 'Guardar'}
        </button>
        <p className="text-[13px] text-slate-500 text-center">Queda anotado como ajuste de conteo.</p>
      </form>
    </div>
  );
};
