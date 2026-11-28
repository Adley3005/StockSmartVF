import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useBodega } from '../../context/BodegaContext';
import { Product } from '../../types';
import { Search, ScanBarcode, X } from 'lucide-react';
import { normalizeText } from '../../utils/helpers';
import { AISLES, Aisle, AisleId, aisleById } from './aisles';
import { ProductTile } from './ProductTile';

interface ProductCounterProps {
  onOpenScanner: () => void;
  onOpenQuantity: (product: Product) => void;
}

/**
 * Mostrador de productos dividido en góndolas.
 * Se ve una góndola a la vez (por defecto "Lo más vendido"); al escribir, busca en toda
 * la tienda y agrupa los resultados por góndola.
 */
export const ProductCounter: React.FC<ProductCounterProps> = ({ onOpenScanner, onOpenQuantity }) => {
  const { products, cart, addToCart, updateCartQuantity, topProducts } = useBodega();
  const [aisleId, setAisleId] = useState<AisleId>('top');
  const [query, setQuery] = useState('');
  const tabsRef = useRef<HTMLDivElement>(null);

  // "Lo más vendido": lo que más salió hoy + los de siempre, hasta 8
  const topSellers = useMemo(() => {
    const ids = new Set<string>();
    const list: Product[] = [];
    const push = (p?: Product) => {
      if (p && !ids.has(p.id) && list.length < 8) {
        ids.add(p.id);
        list.push(p);
      }
    };
    topProducts.forEach((t) => push(products.find((p) => p.id === t.product.id)));
    products.filter((p) => p.isTopSeller).forEach(push);
    return list;
  }, [products, topProducts]);

  const productsByAisle = useMemo(() => {
    const map = {} as Record<AisleId, Product[]>;
    AISLES.forEach((a) => {
      map[a.id] = a.id === 'top' ? topSellers : products.filter((p) => p.category === a.id);
    });
    return map;
  }, [products, topSellers]);

  const q = normalizeText(query.trim());
  const searchResults = useMemo(() => {
    if (!q) return [];
    return AISLES.filter((a) => a.id !== 'top')
      .map((a) => ({
        aisle: a,
        items: productsByAisle[a.id].filter(
          (p) => normalizeText(p.name).includes(q) || p.barcode.includes(q)
        )
      }))
      .filter((g) => g.items.length > 0);
  }, [q, productsByAisle]);

  // Lleva a la vista la pestaña elegida (en móvil la fila se desplaza)
  useEffect(() => {
    const el = tabsRef.current?.querySelector<HTMLElement>(`[data-aisle="${aisleId}"]`);
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [aisleId]);

  const qtyOf = (id: string) => cart.find((ci) => ci.product.id === id)?.quantity ?? 0;

  const renderGrid = (items: Product[], aisle: Aisle, animate: boolean) => (
    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
      {items.map((p, idx) => {
        const qty = qtyOf(p.id);
        const accent = aisle.id === 'top' ? aisleById(p.category).accent : aisle.accent;
        return (
          <div
            key={p.id}
            className={animate ? 'animate-rise' : undefined}
            style={animate ? { animationDelay: `${Math.min(idx, 10) * 30}ms` } : undefined}
          >
            <ProductTile
              product={p}
              inCartQty={qty}
              accent={accent}
              onAdd={() => addToCart(p, 1)}
              onRemoveOne={() => updateCartQuantity(p.id, qty - 1)}
              onOpenQuantity={() => onOpenQuantity(p)}
            />
          </div>
        );
      })}
    </div>
  );

  const current = aisleById(aisleId);
  const currentItems = productsByAisle[aisleId];

  return (
    <div className="space-y-4">
      {/* Buscador + escáner */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="¿Qué te piden?"
            aria-label="Buscar producto por nombre o código"
            className="w-full min-h-[56px] pl-12 pr-12 bg-white text-base rounded-2xl ring-1 ring-slate-200 focus:ring-2 focus:ring-espresso outline-none shadow-sm transition"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              aria-label="Borrar búsqueda"
              className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[48px] min-h-[48px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
        <button
          onClick={onOpenScanner}
          aria-label="Escanear código de barras"
          className="min-w-[56px] min-h-[56px] px-4 rounded-2xl bg-espresso hover:bg-slate-800 text-white flex items-center justify-center gap-2 shadow-sm active:scale-95 transition shrink-0"
        >
          <ScanBarcode className="w-6 h-6 text-ambar" aria-hidden="true" />
          <span className="hidden sm:inline text-[15px] font-bold">Escanear</span>
        </button>
      </div>

      {q ? (
        /* ===== Resultados de búsqueda, agrupados por góndola ===== */
        <div className="space-y-5" aria-live="polite">
          {searchResults.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center ring-1 ring-slate-200 space-y-3">
              <p className="text-4xl" aria-hidden="true">🔎</p>
              <p className="text-lg font-bold text-slate-900">No encontramos "{query.trim()}"</p>
              <p className="text-[15px] text-slate-600">Prueba con otra palabra o escanea el código.</p>
              <button
                onClick={() => setQuery('')}
                className="min-h-[48px] px-5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-[15px] font-bold"
              >
                Ver las góndolas
              </button>
            </div>
          ) : (
            searchResults.map(({ aisle, items }) => (
              <section key={aisle.id} className="space-y-2.5">
                <h3 className="flex items-center gap-2 px-1 text-lg text-slate-900">
                  <span aria-hidden="true">{aisle.emoji}</span>
                  {aisle.label}
                  <span className="font-sans text-[14px] font-semibold text-slate-500">· {items.length}</span>
                </h3>
                {renderGrid(items, aisle, false)}
              </section>
            ))
          )}
        </div>
      ) : (
        <>
          {/* ===== Pestañas de góndolas ===== */}
          <div
            ref={tabsRef}
            role="tablist"
            aria-label="Góndolas"
            className="flex gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-3.5 px-3.5 sm:mx-0 sm:px-0 sm:flex-wrap py-1"
          >
            {AISLES.map((a) => {
              const selected = a.id === aisleId;
              return (
                <button
                  key={a.id}
                  data-aisle={a.id}
                  role="tab"
                  aria-selected={selected}
                  aria-controls="gondola-panel"
                  onClick={() => setAisleId(a.id)}
                  className={`snap-start shrink-0 min-h-[60px] pl-2 pr-4 rounded-2xl flex items-center gap-2.5 transition-all duration-200 active:scale-95 ${
                    selected ? 'shadow-md -translate-y-0.5' : 'bg-white ring-1 ring-slate-200 hover:ring-slate-300'
                  }`}
                  style={selected ? { backgroundColor: a.tint, boxShadow: `inset 0 0 0 2px ${a.accent}` } : undefined}
                >
                  <span
                    className="w-11 h-11 rounded-xl flex items-center justify-center text-2xl"
                    style={{ backgroundColor: selected ? '#FFFFFF' : a.tint }}
                    aria-hidden="true"
                  >
                    {a.emoji}
                  </span>
                  <span className="text-left leading-tight">
                    <span className="block text-[15px] font-bold text-slate-900 whitespace-nowrap">{a.label}</span>
                    <span className="block text-[13px] text-slate-600">
                      {productsByAisle[a.id].length} productos
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* ===== Góndola activa ===== */}
          <section id="gondola-panel" role="tabpanel" aria-label={current.label} className="space-y-3">
            <div
              key={`banner-${aisleId}`}
              className="animate-rise relative overflow-hidden rounded-3xl px-5 py-4 flex items-center justify-between gap-3"
              style={{ backgroundColor: current.tint }}
            >
              <div className="relative z-10 min-w-0">
                <h2 className="text-2xl text-slate-900 leading-tight">{current.label}</h2>
                <p className="text-[14px] text-slate-700">
                  {aisleId === 'top' ? 'Lo que más sale, a un toque' : `${currentItems.length} productos · toca para agregar`}
                </p>
              </div>
              <span className="relative z-10 text-5xl drop-shadow-sm shrink-0 rotate-[-8deg]" aria-hidden="true">
                {current.emoji}
              </span>
              {/* Detalle decorativo */}
              <span
                className="absolute -right-6 -bottom-10 w-32 h-32 rounded-full opacity-30"
                style={{ backgroundColor: current.accent }}
                aria-hidden="true"
              />
            </div>

            {currentItems.length === 0 ? (
              <p className="text-[15px] text-slate-600 px-1">Todavía no hay productos en esta góndola.</p>
            ) : (
              <div key={`grid-${aisleId}`}>{renderGrid(currentItems, current, true)}</div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
