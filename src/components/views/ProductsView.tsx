import React, { useEffect, useMemo, useState } from 'react';
import { useBodega } from '../../context/BodegaContext';
import { Product } from '../../types';
import { Search, X, PackagePlus, ClipboardCheck, Boxes, Truck, Clock, Ban } from 'lucide-react';
import { getStockStatus, getExpiryDetails, normalizeText, getProductEarliestExpiry } from '../../utils/helpers';
import { AISLES } from '../sell/aisles';
import { ProductRow } from '../products/ProductRow';

interface ProductsViewProps {
  onOpenReceiveStock: (product: Product) => void;
  onOpenStockCount: () => void;
  onOpenNewProduct: () => void;
  onOpenMermaModal: (product: Product) => void;
  onOpenEditModal: (product: Product) => void;
}

type View = 'todos' | 'reponer' | 'por_vencer' | 'vencidos';

const VIEWS: { id: View; label: string; icon: React.ReactNode; accent: string; tint: string; empty: string }[] = [
  { id: 'todos', label: 'Todo', icon: <Boxes className="w-5 h-5" />, accent: '#3B2A1E', tint: '#EADFCB', empty: 'Todavía no tienes productos.' },
  { id: 'reponer', label: 'Por reponer', icon: <Truck className="w-5 h-5" />, accent: '#B07A4F', tint: '#F4E6CC', empty: 'Tienes stock de todo. ¡Bien!' },
  { id: 'por_vencer', label: 'Por vencer', icon: <Clock className="w-5 h-5" />, accent: '#D9A441', tint: '#FBEFD2', empty: 'Nada vence en los próximos 7 días.' },
  { id: 'vencidos', label: 'Vencidos', icon: <Ban className="w-5 h-5" />, accent: '#C8372D', tint: '#FBE3E0', empty: 'No hay nada vencido. ¡Bien!' }
];

/** Los filtros que llegan desde Hoy se traducen a las 4 vistas de esta pantalla. */
const toView = (f: string): View =>
  f === 'agotados' || f === 'bajos' ? 'reponer' : f === 'por_vencer' || f === 'vencidos' ? f : 'todos';

/**
 * Productos: cuatro vistas grandes (todo, por reponer, por vencer, vencidos),
 * lista agrupada por góndola y detalles/acciones al tocar cada producto.
 */
export const ProductsView: React.FC<ProductsViewProps> = ({
  onOpenReceiveStock,
  onOpenStockCount,
  onOpenNewProduct,
  onOpenMermaModal,
  onOpenEditModal
}) => {
  const { products, stockCounts, expiryCounts, deleteProduct, inventoryFilterInitial, setInventoryFilterInitial } =
    useBodega();

  const [view, setView] = useState<View>(toView(inventoryFilterInitial || 'todos'));
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Si se llega desde Hoy con un filtro, se aplica
  useEffect(() => {
    setView(toView(inventoryFilterInitial || 'todos'));
  }, [inventoryFilterInitial]);

  const chooseView = (v: View) => {
    setView(v);
    setExpandedId(null);
    setInventoryFilterInitial(v === 'reponer' ? 'agotados' : v);
  };

  const counts: Record<View, number> = {
    todos: stockCounts.total,
    reponer: stockCounts.agotados + stockCounts.bajos,
    por_vencer: expiryCounts.porVencer,
    vencidos: expiryCounts.vencidos
  };

  const groups = useMemo(() => {
    const q = normalizeText(query.trim());
    const visible = products.filter((p) => {
      if (q && !normalizeText(`${p.name} ${p.category}`).includes(q) && !p.barcode.includes(q)) return false;
      if (view === 'reponer') return getStockStatus(p) !== 'OK';
      // Vencimiento: solo cuenta lo que está en el estante (sin stock no hay nada que vencer)
      if (view === 'por_vencer') return p.stock > 0 && getExpiryDetails(p).status === 'Por vencer';
      if (view === 'vencidos') return p.stock > 0 && getExpiryDetails(p).status === 'Vencido';
      return true;
    });

    // Orden: lo más urgente primero en cada vista
    const sorted = [...visible].sort((a, b) => {
      if (view === 'reponer') return a.stock / Math.max(1, a.minStock) - b.stock / Math.max(1, b.minStock);
      if (view === 'por_vencer' || view === 'vencidos') {
        return getProductEarliestExpiry(a).localeCompare(getProductEarliestExpiry(b));
      }
      return a.name.localeCompare(b.name);
    });

    return AISLES.filter((a) => a.id !== 'top')
      .map((aisle) => ({ aisle, items: sorted.filter((p) => p.category === aisle.id) }))
      .filter((g) => g.items.length > 0);
  }, [products, query, view]);

  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const currentView = VIEWS.find((v) => v.id === view)!;

  return (
    <div className="space-y-5 pb-12">
      {/* Buscador y acciones */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Busca un producto"
            aria-label="Buscar producto por nombre, góndola o código"
            className="w-full min-h-[56px] pl-12 pr-12 bg-white text-base rounded-2xl ring-1 ring-slate-200 focus:ring-2 focus:ring-espresso outline-none shadow-sm"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              aria-label="Borrar búsqueda"
              className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[48px] min-h-[48px] flex items-center justify-center text-slate-500"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:flex gap-2">
          <button
            onClick={onOpenNewProduct}
            className="min-h-[56px] px-4 rounded-2xl bg-white ring-1 ring-slate-200 hover:ring-slate-300 text-slate-900 text-[15px] font-bold flex items-center justify-center gap-2 shadow-sm active:scale-95 transition"
          >
            <PackagePlus className="w-5 h-5" aria-hidden="true" />
            Nuevo
          </button>
          <button
            onClick={onOpenStockCount}
            className="min-h-[56px] px-4 rounded-2xl bg-white ring-1 ring-slate-200 hover:ring-slate-300 text-slate-900 text-[15px] font-bold flex items-center justify-center gap-2 shadow-sm active:scale-95 transition"
          >
            <ClipboardCheck className="w-5 h-5" aria-hidden="true" />
            Contar stock
          </button>
        </div>
      </div>

      {/* Cuatro vistas grandes */}
      <div role="tablist" aria-label="Qué productos ver" className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {VIEWS.map((v) => {
          const selected = v.id === view;
          return (
            <button
              key={v.id}
              role="tab"
              aria-selected={selected}
              onClick={() => chooseView(v.id)}
              className={`min-h-[92px] rounded-3xl p-3.5 flex flex-col justify-between text-left transition-all duration-200 active:scale-[0.97] ${
                selected ? 'shadow-md -translate-y-0.5' : 'bg-white ring-1 ring-slate-200 hover:ring-slate-300'
              }`}
              style={selected ? { backgroundColor: v.tint, boxShadow: `inset 0 0 0 2px ${v.accent}` } : undefined}
            >
              <span className="flex items-center justify-between">
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-white"
                  style={{ backgroundColor: v.accent }}
                  aria-hidden="true"
                >
                  {v.icon}
                </span>
                <span className="font-display text-3xl text-slate-900 tabular-nums leading-none">{counts[v.id]}</span>
              </span>
              <span className="text-[15px] font-bold text-slate-900 mt-2">{v.label}</span>
            </button>
          );
        })}
      </div>

      {/* Lista agrupada por góndola */}
      {total === 0 ? (
        <div className="bg-white rounded-3xl p-8 text-center ring-1 ring-slate-200 space-y-2">
          <p className="text-lg font-bold text-slate-900">
            {query ? `No encontramos "${query.trim()}"` : currentView.empty}
          </p>
          {query && (
            <button
              onClick={() => setQuery('')}
              className="min-h-[48px] px-5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-[15px] font-bold"
            >
              Borrar búsqueda
            </button>
          )}
        </div>
      ) : (
        <div key={view} className="space-y-6">
          {groups.map(({ aisle, items }) => (
            <section key={aisle.id} className="animate-rise space-y-2.5" aria-labelledby={`g-${aisle.id}`}>
              <h2 id={`g-${aisle.id}`} className="flex items-center gap-2 px-1 text-lg text-slate-900">
                <span aria-hidden="true">{aisle.emoji}</span>
                {aisle.label}
                <span className="font-sans text-[14px] font-semibold text-slate-500">· {items.length}</span>
              </h2>
              <ul className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 items-start">
                {items.map((p) => (
                  <ProductRow
                    key={p.id}
                    product={p}
                    tint={aisle.tint}
                    expanded={expandedId === p.id}
                    onToggle={() => setExpandedId(expandedId === p.id ? null : p.id)}
                    onReceive={() => onOpenReceiveStock(p)}
                    onEdit={() => onOpenEditModal(p)}
                    onMerma={() => onOpenMermaModal(p)}
                    onDelete={() => {
                      deleteProduct(p.id);
                      setExpandedId(null);
                    }}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
