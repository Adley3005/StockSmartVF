import React, { useState } from 'react';
import { Minus, Plus, ShoppingCart } from 'lucide-react';
import { CartItem, Product } from '../../types';
import { clampAddQuantity, remainingToAdd } from '../../domain/validation';
import { formatCurrency, formatUnitPlural } from '../../utils/helpers';

interface ScanResultProps {
  product: Product;
  code: string;
  cart: CartItem[];
  onAdd: (quantity: number) => void;
}

/** Atajos de cantidad típicos de bodega (media docena, docena). */
const QUICK = [2, 6, 12];

/**
 * Producto encontrado al escanear: se elige cuántas unidades agregar.
 * El tope es lo que queda en stock menos lo que ya está en la canasta.
 * Se monta con `key={code}`: cada escaneo empieza en 1.
 */
export const ScanResult: React.FC<ScanResultProps> = ({ product, code, cart, onAdd }) => {
  const max = remainingToAdd(product, cart);
  const inCart = cart.filter((i) => i.product.id === product.id).reduce((n, i) => n + i.quantity, 0);
  const [qty, setQty] = useState(() => clampAddQuantity(1, max));
  const q = clampAddQuantity(qty, max); // por si el stock bajó mientras estaba abierto
  const set = (n: number) => setQty(clampAddQuantity(n, max));

  return (
    <div className="space-y-3">
      <div className="p-4 rounded-2xl bg-white text-slate-900 space-y-1">
        <p className="text-[13px] font-bold text-emerald-700">Encontrado · {code}</p>
        <p className="text-lg font-black leading-tight">{product.name}</p>
        <div className="flex items-baseline justify-between pt-1">
          <span className="text-[14px] text-slate-600">Quedan {formatUnitPlural(product.stock, product.unit)}</span>
          <span className="text-2xl font-black tabular-nums">{formatCurrency(product.price)}</span>
        </div>
        {inCart > 0 && (
          <p className="text-[14px] font-bold text-slate-700">Ya tienes {inCart} en la canasta.</p>
        )}
      </div>

      {max === 0 ? (
        <p role="status" className="p-3 rounded-2xl bg-amber-100 text-amber-900 text-[15px] font-bold">
          {product.stock <= 0
            ? 'El sistema dice que está agotado. Si sí tienes, corrígelo en Productos con "Contar stock".'
            : `Ya están en la canasta las ${product.stock} que hay en stock.`}
        </p>
      ) : (
        <>
          {/* Cuántas agregar */}
          <div className="p-3 rounded-2xl bg-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[15px] font-bold text-slate-100">¿Cuántas?</span>
              <span className="text-[13px] text-slate-300">Puedes agregar hasta {max}</span>
            </div>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => set(q - 1)}
                disabled={q <= 1}
                aria-label="Una menos"
                className="w-12 h-12 rounded-2xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center disabled:opacity-40"
              >
                <Minus className="w-5 h-5" />
              </button>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={max}
                value={q}
                onChange={(e) => set(parseInt(e.target.value) || 1)}
                aria-label={`Unidades de ${product.name} a agregar`}
                className="w-20 h-12 text-center font-mono font-black text-2xl rounded-2xl bg-white text-slate-900 outline-none border-2 border-transparent focus:border-ambar"
              />
              <button
                type="button"
                onClick={() => set(q + 1)}
                disabled={q >= max}
                aria-label={q >= max ? 'No quedan más' : 'Una más'}
                className="w-12 h-12 rounded-2xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center disabled:opacity-40"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
            {/* Atajos: solo los que caben en el stock */}
            {QUICK.some((n) => n <= max) && (
              <div className="flex justify-center gap-2">
                {QUICK.filter((n) => n <= max).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => set(n)}
                    aria-pressed={q === n}
                    className={`min-h-[44px] min-w-[56px] px-3 rounded-xl text-[15px] font-bold ${
                      q === n ? 'bg-ambar text-espresso' : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    {n === 6 ? '½ doc.' : n === 12 ? '1 doc.' : `×${n}`}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={() => onAdd(q)}
            className="w-full min-h-[56px] rounded-2xl bg-ambar hover:bg-ambar-hover text-espresso text-base font-black flex items-center justify-center gap-2"
          >
            <ShoppingCart className="w-5 h-5" aria-hidden="true" />
            Agregar {q} · {formatCurrency(product.price * q)}
          </button>
        </>
      )}
    </div>
  );
};
