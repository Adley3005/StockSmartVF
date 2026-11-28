import React, { useMemo, useState } from 'react';
import { useBodega } from '../../context/BodegaContext';
import { CustomerFiado } from '../../types';
import { Search, X, UserPlus, Users, AlertCircle, Clock } from 'lucide-react';
import { formatCurrency, normalizeText, getFiadoStatus } from '../../utils/helpers';
import { FiadoRow } from '../fiados/FiadoRow';

interface FiadosViewProps {
  onOpenAbonoModal: (customer: CustomerFiado) => void;
  onOpenWhatsAppReminder: (customer: CustomerFiado) => void;
  onOpenCustomerDetail: (customer: CustomerFiado) => void;
  onOpenNewCustomerModal: () => void;
}

type View = 'todos' | 'tope' | 'cerca';

/**
 * Cuaderno de fiados: un resumen grande (cuánto te deben), tres vistas
 * y una lista de vecinos ordenada por riesgo, con detalles al tocar.
 */
export const FiadosView: React.FC<FiadosViewProps> = ({
  onOpenAbonoModal,
  onOpenWhatsAppReminder,
  onOpenCustomerDetail,
  onOpenNewCustomerModal
}) => {
  const { customers, fiadosSummary } = useBodega();
  const [view, setView] = useState<View>('todos');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const nearCount = customers.filter((c) => getFiadoStatus(c) === 'Cerca del tope').length;

  const views: { id: View; label: string; count: number; icon: React.ReactNode; accent: string; tint: string; empty: string }[] = [
    { id: 'todos', label: 'Todos', count: customers.length, icon: <Users className="w-5 h-5" />, accent: '#3B2A1E', tint: '#EADFCB', empty: 'Todavía no hay vecinos en el cuaderno.' },
    { id: 'tope', label: 'Pasaron su tope', count: fiadosSummary.overLimitCount, icon: <AlertCircle className="w-5 h-5" />, accent: '#C8372D', tint: '#FBE3E0', empty: 'Nadie pasó su tope. ¡Bien!' },
    { id: 'cerca', label: 'Cerca del tope', count: nearCount, icon: <Clock className="w-5 h-5" />, accent: '#D9A441', tint: '#FBEFD2', empty: 'Nadie está cerca de su tope.' }
  ];

  const list = useMemo(() => {
    const q = normalizeText(query.trim());
    return customers
      .filter((c) => !q || normalizeText(`${c.name} ${c.reference}`).includes(q))
      .filter((c) => {
        const s = getFiadoStatus(c);
        if (view === 'tope') return s === 'Pasó su tope';
        if (view === 'cerca') return s === 'Cerca del tope';
        return true;
      })
      .sort((a, b) => b.balance / Math.max(1, b.creditLimit) - a.balance / Math.max(1, a.creditLimit));
  }, [customers, query, view]);

  const currentView = views.find((v) => v.id === view)!;

  return (
    <div className="space-y-5 pb-12">
      {/* Resumen: cuánto te deben */}
      <div className="relative overflow-hidden rounded-3xl bg-espresso text-white px-5 py-5">
        <p className="text-[15px] text-slate-300">Te deben</p>
        <p className="font-display text-5xl text-ambar tabular-nums leading-tight">
          {formatCurrency(fiadosSummary.totalDebt)}
        </p>
        <p className="text-[15px] text-slate-200 mt-1">
          {fiadosSummary.debtorCount} {fiadosSummary.debtorCount === 1 ? 'vecino debe' : 'vecinos deben'}
          {fiadosSummary.overLimitCount > 0 &&
            ` · ${fiadosSummary.overLimitCount} ${fiadosSummary.overLimitCount === 1 ? 'pasó' : 'pasaron'} su tope`}
        </p>
        <p className="font-hand text-2xl text-caramelo absolute right-5 top-4 rotate-[-6deg]" aria-hidden="true">
          cuaderno
        </p>
        <span className="absolute -right-10 -bottom-14 w-40 h-40 rounded-full bg-ambar/15" aria-hidden="true" />
      </div>

      {/* Buscador y nuevo vecino */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Busca un vecino"
            aria-label="Buscar vecino por nombre o dirección"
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
        <button
          onClick={onOpenNewCustomerModal}
          className="min-h-[56px] px-5 rounded-2xl bg-white ring-1 ring-slate-200 hover:ring-slate-300 text-slate-900 text-[15px] font-bold flex items-center justify-center gap-2 shadow-sm active:scale-95 transition"
        >
          <UserPlus className="w-5 h-5" aria-hidden="true" />
          Nuevo vecino
        </button>
      </div>

      {/* Tres vistas */}
      <div role="tablist" aria-label="Qué vecinos ver" className="grid grid-cols-3 gap-2.5">
        {views.map((v) => {
          const selected = v.id === view;
          return (
            <button
              key={v.id}
              role="tab"
              aria-selected={selected}
              onClick={() => {
                setView(v.id);
                setExpandedId(null);
              }}
              className={`min-h-[96px] rounded-3xl p-3 flex flex-col justify-between text-left transition-all duration-200 active:scale-[0.97] ${
                selected ? 'shadow-md -translate-y-0.5' : 'bg-white ring-1 ring-slate-200 hover:ring-slate-300'
              }`}
              style={selected ? { backgroundColor: v.tint, boxShadow: `inset 0 0 0 2px ${v.accent}` } : undefined}
            >
              <span className="flex items-center justify-between gap-1">
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: v.accent }}
                  aria-hidden="true"
                >
                  {v.icon}
                </span>
                <span className="font-display text-3xl text-slate-900 tabular-nums leading-none">{v.count}</span>
              </span>
              <span className="text-[14px] font-bold text-slate-900 leading-tight mt-2">{v.label}</span>
            </button>
          );
        })}
      </div>

      {/* Lista de vecinos */}
      {list.length === 0 ? (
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
        <ul key={view} className="animate-rise grid grid-cols-1 lg:grid-cols-2 gap-2.5 items-start">
          {list.map((c) => (
            <FiadoRow
              key={c.id}
              customer={c}
              expanded={expandedId === c.id}
              onToggle={() => setExpandedId(expandedId === c.id ? null : c.id)}
              onAbono={() => onOpenAbonoModal(c)}
              onWhatsApp={() => onOpenWhatsAppReminder(c)}
              onOpenLibreta={() => onOpenCustomerDetail(c)}
            />
          ))}
        </ul>
      )}
    </div>
  );
};
