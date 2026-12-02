import React from 'react';
import { Product } from '../../types';
import { Plus, Minus } from 'lucide-react';
import { formatCurrency, getStockStatus, formatUnitPlural } from '../../utils/helpers';

interface ProductTileProps {
  product: Product;
  inCartQty: number;
  accent: string;
  onAdd: () => void;
  onRemoveOne: () => void;
  onOpenQuantity: () => void;
}

/**
 * Tarjeta de producto del mostrador.
 * - Tocar la tarjeta o "Agregar" suma 1.
 * - En la canasta se convierte en − cantidad +; tocar la cantidad permite escribirla.
 * - El stock solo se muestra cuando importa (bajo o agotado), siempre con texto.
 */
export const ProductTile: React.FC<ProductTileProps> = ({
  product,
  inCartQty,
  accent,
  onAdd,
  onRemoveOne,
  onOpenQuantity
}) => {
  const status = getStockStatus(product);
  const inCart = inCartQty > 0;
  // Ya están en la canasta todas las unidades que hay
  const atMax = inCartQty >= product.stock;

  return (
    <div
      onClick={onAdd}
      className={`group relative h-full bg-white rounded-3xl p-3.5 pt-4 flex flex-col gap-2 cursor-pointer select-none transition-all duration-200 active:scale-[0.97] ${
        inCart
          ? 'ring-2 ring-espresso shadow-lg shadow-espresso/10'
          : 'ring-1 ring-slate-200 hover:ring-slate-300 hover:-translate-y-0.5 hover:shadow-md'
      } ${status === 'Agotado' ? 'opacity-70' : ''}`}
    >
      {/* Barra de color de la góndola */}
      <span
        className="absolute top-0 left-5 right-5 h-1 rounded-b-full"
        style={{ backgroundColor: accent }}
        aria-hidden="true"
      />

      <p className="text-[15px] font-bold text-slate-900 leading-snug line-clamp-2 min-h-[2.6em]">
        {product.name}
      </p>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-display text-[22px] leading-none text-slate-900 tabular-nums whitespace-nowrap">
          {formatCurrency(product.price)}
        </span>
        {status !== 'OK' && (
          <span
            className={`text-[13px] font-bold px-2 py-0.5 rounded-lg shrink-0 ${
              status === 'Agotado' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-900'
            }`}
          >
            {status === 'Agotado' ? 'Agotado' : `Quedan ${product.stock}`}
          </span>
        )}
      </div>

      {inCart ? (
        <div className="flex items-center justify-between gap-1 mt-auto" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={onRemoveOne}
            aria-label={`Quitar uno de ${product.name}`}
            className="w-11 h-11 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 flex items-center justify-center active:scale-90 transition"
          >
            <Minus className="w-5 h-5" />
          </button>
          <button
            onClick={onOpenQuantity}
            aria-label={`${formatUnitPlural(inCartQty, product.unit)} en la canasta. Toca para escribir la cantidad`}
            className="flex-1 min-h-[44px] rounded-2xl text-xl font-black text-slate-900 tabular-nums hover:bg-slate-50"
          >
            {inCartQty}
          </button>
          <button
            onClick={onAdd}
            disabled={atMax}
            aria-label={atMax ? `No quedan más de ${product.name}` : `Agregar otro ${product.name}`}
            className="w-11 h-11 rounded-2xl bg-ambar hover:bg-ambar-hover text-espresso flex items-center justify-center active:scale-90 transition disabled:bg-slate-100 disabled:text-slate-400 disabled:active:scale-100"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
      ) : (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onAdd();
          }}
          className="mt-auto min-h-[44px] rounded-2xl bg-slate-100 group-hover:bg-ambar text-slate-900 text-[15px] font-bold flex items-center justify-center gap-1.5 transition-colors"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
          Agregar
        </button>
      )}
    </div>
  );
};
