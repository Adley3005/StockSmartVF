import React, { useEffect, useState } from 'react';
import { Product } from '../../types';
import { ChevronDown, Truck, Edit3, PackageMinus, Trash2 } from 'lucide-react';
import {
  formatCurrency,
  getStockStatus,
  getExpiryDetails,
  formatUnitPlural,
  getUnitPluralName,
  formatDateShort,
  getDaysDifference
} from '../../utils/helpers';

interface ProductRowProps {
  product: Product;
  tint: string;
  expanded: boolean;
  onToggle: () => void;
  onReceive: () => void;
  onEdit: () => void;
  onMerma: () => void;
  onDelete: () => void;
}

/**
 * Fila de producto: a simple vista solo nombre, cuánto queda y los avisos que importan.
 * Al tocarla se abren los detalles (lotes, mínimo, código) y las acciones.
 */
export const ProductRow: React.FC<ProductRowProps> = ({
  product,
  tint,
  expanded,
  onToggle,
  onReceive,
  onEdit,
  onMerma,
  onDelete
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Al cerrar la fila se olvida la confirmación de eliminar
  useEffect(() => {
    if (!expanded) setConfirmDelete(false);
  }, [expanded]);
  const stock = getStockStatus(product);
  const expiry = getExpiryDetails(product);
  const ratio = Math.min(100, Math.round((product.stock / Math.max(1, product.minStock)) * 100));
  const lots = [...(product.lots || [])]
    .filter((l) => l.quantity > 0)
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

  const stockTone =
    stock === 'Agotado' ? 'bg-red-100 text-red-800' : stock === 'Bajo' ? 'bg-amber-100 text-amber-900' : '';
  const expiryTone =
    product.stock <= 0 ? '' : expiry.status === 'Vencido' ? 'bg-red-600 text-white' : expiry.status === 'Por vencer' ? 'bg-amber-100 text-amber-900' : '';

  return (
    <li
      className={`bg-white rounded-3xl transition-shadow ${
        expanded ? 'ring-2 ring-espresso shadow-lg shadow-espresso/10' : 'ring-1 ring-slate-200'
      }`}
    >
      <button
        onClick={onToggle}
        aria-expanded={expanded}
        className="w-full min-h-[72px] px-3.5 py-3 flex items-center gap-3 text-left rounded-3xl focus-visible:outline-2 focus-visible:outline-espresso"
      >
        {/* Cuánto queda, de un vistazo (color según el estado del stock) */}
        <span
          className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 font-display text-xl tabular-nums ${
            stock === 'Agotado' ? 'bg-red-100 text-red-800' : stock === 'Bajo' ? 'bg-amber-100 text-amber-900' : 'text-slate-900'
          }`}
          style={stock === 'OK' ? { backgroundColor: tint } : undefined}
          aria-hidden="true"
        >
          {product.stock}
        </span>

        <span className="flex-1 min-w-0">
          <span className="block text-base font-bold text-slate-900 leading-snug truncate">{product.name}</span>
          <span className="flex flex-wrap items-center gap-1.5 mt-1">
            <span className="text-[14px] text-slate-600">
              {stock === 'Agotado' ? 'Sin stock' : `${product.stock === 1 ? product.unit : getUnitPluralName(product.unit)} en stock`}
            </span>
            {stockTone && (
              <span className={`text-[13px] font-bold px-2 py-0.5 rounded-lg ${stockTone}`}>
                {stock === 'Agotado' ? 'Agotado' : 'Reponer'}
              </span>
            )}
            {expiryTone && (
              <span className={`text-[13px] font-bold px-2 py-0.5 rounded-lg ${expiryTone}`}>{expiry.label}</span>
            )}
          </span>
        </span>

        <span className="flex items-center gap-1 shrink-0">
          <span className="font-display text-lg text-slate-900 tabular-nums">{formatCurrency(product.price)}</span>
          <ChevronDown
            className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </span>
      </button>

      {expanded && (
        <div className="animate-rise px-4 pb-4 space-y-4">
          {/* Stock frente al mínimo */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-[14px]">
              <span className="text-slate-600">Stock</span>
              <span className="font-bold text-slate-900">
                {product.stock} de un mínimo de {product.minStock}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
              <div
                className={`h-full rounded-full ${
                  stock === 'Agotado' ? 'bg-semaforo-rojo' : stock === 'Bajo' ? 'bg-semaforo-ambar' : 'bg-semaforo-verde'
                }`}
                style={{ width: `${ratio}%` }}
              />
            </div>
          </div>

          {/* Lotes (FEFO: el primero es el que se vende primero) */}
          <div className="space-y-1.5">
            <p className="text-[14px] text-slate-600">
              {lots.length === 0 ? 'Sin lotes en stock' : lots.length === 1 ? '1 lote' : `${lots.length} lotes · se vende primero el de arriba`}
            </p>
            {lots.length > 0 && (
              <ul className="rounded-2xl bg-slate-50 divide-y divide-slate-200 overflow-hidden">
                {lots.map((lot) => {
                  const days = getDaysDifference(lot.expiryDate);
                  const tone = days < 0 ? 'text-red-700' : days <= 7 ? 'text-amber-800' : 'text-slate-700';
                  return (
                    <li key={lot.id} className="flex items-center justify-between px-3 py-2.5 text-[15px]">
                      <span className="font-bold text-slate-900">{formatUnitPlural(lot.quantity, product.unit)}</span>
                      <span className={`font-semibold ${tone}`}>
                        {days < 0
                          ? `Vencido hace ${Math.abs(days)} ${Math.abs(days) === 1 ? 'día' : 'días'}`
                          : `Vence el ${formatDateShort(lot.expiryDate)}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            {product.barcode && <p className="text-[13px] text-slate-500 font-mono">Código {product.barcode}</p>}
          </div>

          {/* Acciones */}
          {confirmDelete ? (
            <div className="p-3 rounded-2xl bg-red-50 ring-2 ring-red-300 space-y-2">
              <p className="text-[15px] font-bold text-red-900">
                ¿Eliminar "{product.name}"? No se puede deshacer.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="min-h-[48px] rounded-2xl bg-white ring-1 ring-slate-300 text-slate-900 text-[15px] font-bold"
                >
                  Cancelar
                </button>
                <button
                  onClick={onDelete}
                  className="min-h-[48px] rounded-2xl bg-semaforo-rojo text-white text-[15px] font-bold"
                >
                  Sí, eliminar
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <button
                onClick={onReceive}
                className="w-full min-h-[52px] rounded-2xl bg-ambar hover:bg-ambar-hover text-espresso text-base font-black flex items-center justify-center gap-2 active:scale-[0.98] transition"
              >
                <Truck className="w-5 h-5" aria-hidden="true" />
                Recibir mercadería
              </button>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={onEdit}
                  className="min-h-[52px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-[14px] font-bold flex flex-col items-center justify-center gap-0.5"
                >
                  <Edit3 className="w-5 h-5" aria-hidden="true" />
                  Editar
                </button>
                <button
                  onClick={onMerma}
                  className="min-h-[52px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-[14px] font-bold flex flex-col items-center justify-center gap-0.5"
                >
                  <PackageMinus className="w-5 h-5" aria-hidden="true" />
                  Merma
                </button>
                <button
                  onClick={() => setConfirmDelete(true)}
                  className="min-h-[52px] rounded-2xl bg-white ring-1 ring-red-200 hover:bg-red-50 text-red-800 text-[14px] font-bold flex flex-col items-center justify-center gap-0.5"
                >
                  <Trash2 className="w-5 h-5" aria-hidden="true" />
                  Eliminar
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </li>
  );
};
