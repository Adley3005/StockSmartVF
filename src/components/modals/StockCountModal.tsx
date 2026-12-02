import React, { useState, useEffect, useMemo } from 'react';
import { useBodega } from '../../context/BodegaContext';
import { Product, ProductCategory } from '../../types';
import { ClipboardCheck, Check, X, ArrowRight, ArrowLeft, Zap, LayoutList } from 'lucide-react';
import { formatUnitPlural, getTodayISO } from '../../utils/helpers';
import { LIMITS } from '../../domain/validation';
import { needsExpiryForCount, quickCountProducts } from '../../domain/stockCount';

interface StockCountModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type Mode = 'rapido' | 'completo';
interface Step {
  label: string;
  items: Product[];
}

const CATEGORIES: ProductCategory[] = ['Abarrotes', 'Lácteos', 'Bebidas', 'Snacks', 'Limpieza'];

/**
 * Contar stock.
 * - Rápido: solo agotados, por reponer y lo más vendido de la semana (para hacerlo seguido).
 * - Todo: pasillo por pasillo.
 * Solo se ajusta lo que la persona cambió. Si sube un producto sin lotes, se pide su vencimiento.
 */
export const StockCountModal: React.FC<StockCountModalProps> = ({ isOpen, onClose }) => {
  const { products, sales, adjustStockCount } = useBodega();
  const today = getTodayISO();

  const [mode, setMode] = useState<Mode | null>(null);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isReviewStep, setIsReviewStep] = useState<boolean>(false);
  // Solo lo que la persona tocó
  const [touchedCounts, setTouchedCounts] = useState<Record<string, number>>({});
  const [expiries, setExpiries] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const quickItems = useMemo(() => quickCountProducts(products, sales, today), [products, sales, today]);

  useEffect(() => {
    if (isOpen) {
      setMode(null);
      setStepIndex(0);
      setIsReviewStep(false);
      setTouchedCounts({});
      setExpiries({});
      setError(null);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const steps: Step[] =
    mode === 'rapido'
      ? [{ label: 'Rápido', items: quickItems }]
      : CATEGORIES.map((c) => ({ label: c, items: products.filter((p) => p.category === c) }));
  const step = steps[stepIndex];

  const handleCountChange = (productId: string, val: number) => {
    setError(null);
    setTouchedCounts((prev) => ({ ...prev, [productId]: Math.min(LIMITS.maxUnits, Math.max(0, val)) }));
  };

  const differences = Object.entries(touchedCounts)
    .map(([productId, physicalCount]) => {
      const product = products.find((p) => p.id === productId);
      if (!product) return null;
      return { product, systemStock: product.stock, physicalCount, diff: physicalCount - product.stock };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null && item.diff !== 0);

  const handleNext = () => {
    // Antes de avanzar: si subiste un producto sin lotes, falta su vencimiento
    const missing = step.items.find(
      (p) => touchedCounts[p.id] !== undefined && needsExpiryForCount(p, touchedCounts[p.id]) && !expiries[p.id]
    );
    if (missing) {
      setError(`Falta la fecha de vencimiento de "${missing.name}".`);
      return;
    }
    if (stepIndex < steps.length - 1) setStepIndex(stepIndex + 1);
    else setIsReviewStep(true);
  };

  const handlePrev = () => {
    if (isReviewStep) setIsReviewStep(false);
    else if (stepIndex > 0) setStepIndex(stepIndex - 1);
    else setMode(null);
  };

  const handleConfirmAdjust = () => {
    const adjustments = differences.map(({ product, physicalCount }) => ({
      productId: product.id,
      physicalCount,
      expiryDate: expiries[product.id]
    }));
    const result = adjustStockCount(adjustments);
    if (result.ok) onClose();
    else setError(result.error ?? 'No se pudo guardar.');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 select-none"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-3xl max-w-xl w-full p-4 sm:p-6 shadow-2xl flex flex-col max-h-[92vh] border border-slate-200">

        {/* Encabezado */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-slate-900 text-emerald-400 flex items-center justify-center font-bold">
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900">Contar stock</h3>
              <p className="text-xs text-slate-500">
                {mode === null
                  ? '¿Qué quieres contar hoy?'
                  : isReviewStep
                  ? 'Último paso: revisa las diferencias'
                  : mode === 'rapido'
                  ? `Conteo rápido: ${step.items.length} productos`
                  : `Paso ${stepIndex + 1} de ${steps.length}: pasillo de ${step.label}`}
              </p>
            </div>
          </div>

          <button onClick={onClose} className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600" aria-label="Cerrar">
            <X className="w-5 h-5" />
          </button>
        </div>

        {mode === null ? (
          /* Elegir el tipo de conteo */
          <div className="py-4 space-y-3">
            <button
              onClick={() => setMode('rapido')}
              className="w-full p-4 rounded-2xl bg-ambar hover:bg-ambar-hover text-espresso text-left flex items-center gap-3"
            >
              <Zap className="w-7 h-7 shrink-0" aria-hidden="true" />
              <span>
                <span className="block text-base font-black">Rápido · {quickItems.length} productos</span>
                <span className="block text-[14px] leading-snug">
                  Agotados, por reponer y lo más vendido de la semana. Unos minutos.
                </span>
              </span>
            </button>
            <button
              onClick={() => setMode('completo')}
              className="w-full p-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-left flex items-center gap-3"
            >
              <LayoutList className="w-7 h-7 shrink-0 text-slate-600" aria-hidden="true" />
              <span>
                <span className="block text-base font-black">Todo · {products.length} productos</span>
                <span className="block text-[14px] text-slate-600 leading-snug">Pasillo por pasillo. Para el conteo del mes.</span>
              </span>
            </button>
          </div>
        ) : (
          <>
            {/* Avance (solo en el conteo completo) */}
            {mode === 'completo' && (
              <div className="py-2.5 flex items-center justify-between gap-1 text-xs">
                {steps.map((s, idx) => (
                  <div
                    key={s.label}
                    className={`flex-1 text-center py-1.5 rounded-lg font-bold text-xs truncate transition ${
                      !isReviewStep && stepIndex === idx
                        ? 'bg-emerald-600 text-white'
                        : idx < stepIndex || isReviewStep
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {s.label}
                  </div>
                ))}
                <div className={`flex-1 text-center py-1.5 rounded-lg font-bold text-xs truncate transition ${isReviewStep ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                  Resumen
                </div>
              </div>
            )}

            <div className="my-3 overflow-y-auto flex-1 space-y-2 pr-1">
              {!isReviewStep ? (
                <div className="space-y-2">
                  <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 text-xs text-slate-600">
                    <p className="font-bold text-slate-800">
                      {mode === 'rapido' ? 'Lo que más se mueve y lo que está por acabarse' : `Estás en: ${step.label} (${step.items.length} productos)`}
                    </p>
                    <p className="text-xs mt-0.5">Cambia solo lo que no coincide con tu estante.</p>
                  </div>

                  {step.items.length === 0 && (
                    <p className="p-6 text-center text-[15px] text-slate-600">No hay productos para contar aquí.</p>
                  )}

                  {step.items.map((p) => {
                    const isTouched = touchedCounts[p.id] !== undefined;
                    const currentPhysical = isTouched ? touchedCounts[p.id] : p.stock;
                    const diff = currentPhysical - p.stock;
                    const askExpiry = isTouched && needsExpiryForCount(p, currentPhysical);

                    return (
                      <div
                        key={p.id}
                        className={`p-3 rounded-2xl border shadow-xs transition ${
                          isTouched ? 'bg-emerald-50/40 border-emerald-300' : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex-1 truncate">
                            <p className="text-xs font-bold text-slate-900 truncate">{p.name}</p>
                            <p className="text-xs text-slate-500">
                              Sistema: <strong className="font-mono text-slate-800">{formatUnitPlural(p.stock, p.unit)}</strong>
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleCountChange(p.id, currentPhysical - 1)}
                                aria-label={`Una menos de ${p.name}`}
                                className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold flex items-center justify-center text-base active:scale-95 cursor-pointer"
                              >
                                -
                              </button>
                              <input
                                type="number"
                                inputMode="numeric"
                                min="0"
                                max={LIMITS.maxUnits}
                                value={currentPhysical}
                                onChange={(e) => handleCountChange(p.id, parseInt(e.target.value) || 0)}
                                aria-label={`Unidades de ${p.name} en el estante`}
                                className="w-16 h-11 text-center font-mono font-black text-base rounded-xl border border-slate-300"
                              />
                              <button
                                type="button"
                                onClick={() => handleCountChange(p.id, currentPhysical + 1)}
                                aria-label={`Una más de ${p.name}`}
                                className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold flex items-center justify-center text-base active:scale-95 cursor-pointer"
                              >
                                +
                              </button>
                            </div>

                            {diff !== 0 && (
                              <span className={`text-xs font-black px-2 py-1 rounded-lg ${diff > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                                {diff > 0 ? `+${diff}` : diff}
                              </span>
                            )}
                          </div>
                        </div>

                        {askExpiry && (
                          <label className="mt-2 flex items-center justify-between gap-2 text-[14px] font-bold text-slate-800">
                            <span>¿Cuándo vencen?</span>
                            <input
                              type="date"
                              required
                              min={today}
                              value={expiries[p.id] ?? ''}
                              onChange={(e) => {
                                setError(null);
                                setExpiries((prev) => ({ ...prev, [p.id]: e.target.value }));
                              }}
                              className="min-h-[44px] px-2 rounded-xl border-2 border-slate-300 text-base font-normal"
                            />
                          </label>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* Resumen de diferencias */
                <div className="space-y-3">
                  <div className="bg-slate-900 text-white p-4 rounded-2xl space-y-1">
                    <p className="text-sm font-black text-white">Resumen del conteo</p>
                    <p className="text-xs text-slate-300">
                      {differences.length === 0
                        ? 'No cambiaste nada: tu estante coincide con el sistema.'
                        : `Se ajustarán ${differences.length} ${differences.length === 1 ? 'producto' : 'productos'}.`}
                    </p>
                  </div>

                  {differences.length > 0 ? (
                    <div className="space-y-2">
                      {differences.map(({ product, systemStock, physicalCount, diff }) => (
                        <div key={product.id} className="p-3 rounded-2xl bg-white border border-slate-200 flex items-center justify-between text-xs">
                          <div>
                            <p className="font-bold text-slate-900">{product.name}</p>
                            <p className="text-slate-500 font-mono">
                              Sistema: {systemStock} → Estante: {physicalCount} {product.unit}
                            </p>
                          </div>
                          <span className={`px-2.5 py-1 rounded-xl font-black font-mono ${diff > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                            {diff > 0 ? `+${diff} sobrante` : `${diff} faltante`}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-8 text-center text-emerald-700 bg-emerald-50 rounded-2xl border border-emerald-200">
                      <Check className="w-10 h-10 mx-auto text-emerald-600 mb-2" />
                      <p className="font-bold">Todo coincide</p>
                      <p className="text-xs mt-1 text-slate-600">Igual se anota que hoy contaste.</p>
                    </div>
                  )}

                </div>
              )}
            </div>

            {error && (
              <p role="alert" className="mb-2 p-2.5 rounded-xl bg-red-50 border border-red-300 text-[14px] font-bold text-red-900">{error}</p>
            )}

            {/* Acciones */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <button
                onClick={handlePrev}
                className="min-h-[46px] px-4 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs flex items-center gap-1"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Atrás</span>
              </button>

              {!isReviewStep ? (
                <button
                  onClick={handleNext}
                  className="min-h-[46px] px-5 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs rounded-xl flex items-center gap-1.5 transition"
                >
                  <span>{stepIndex === steps.length - 1 ? 'Revisar diferencias' : 'Siguiente pasillo'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={handleConfirmAdjust}
                  className="min-h-[46px] px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl flex items-center gap-2 shadow-md transition"
                >
                  <Check className="w-4 h-4" />
                  <span>{differences.length === 0 ? 'GUARDAR CONTEO' : 'CONFIRMAR AJUSTES'}</span>
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
