import React from 'react';
import { useBodega } from '../../context/BodegaContext';

type LightFilter = 'vencidos' | 'por_vencer' | 'todos';

interface Light {
  id: string;
  label: string;
  count: number;
  filter: LightFilter;
  dot: string;
  tint: string;
  text: string;
}

/**
 * Semáforo de vencimientos: tres luces grandes (rojo, ámbar, verde) con número y texto.
 * El color nunca va solo: cada luz lleva su etiqueta. Tocar una luz abre Productos ya filtrado.
 */
export const ExpiryTrafficLight: React.FC = () => {
  const { expiryCounts, setInventoryFilterInitial, setActiveTab } = useBodega();
  const { vencidos, porVencer, vigente, total } = expiryCounts;

  const lights: Light[] = [
    { id: 'vencidos', label: 'Vencidos', count: vencidos, filter: 'vencidos', dot: 'bg-[#C8372D]', tint: 'bg-red-50', text: 'text-red-800' },
    { id: 'por_vencer', label: 'Por vencer', count: porVencer, filter: 'por_vencer', dot: 'bg-[#D9A441]', tint: 'bg-amber-50', text: 'text-amber-900' },
    { id: 'vigentes', label: 'Vigentes', count: vigente, filter: 'todos', dot: 'bg-[#4C8A4F]', tint: 'bg-green-50', text: 'text-green-800' }
  ];

  const openProducts = (filter: LightFilter) => {
    setInventoryFilterInitial(filter);
    setActiveTab('productos');
  };

  return (
    <section aria-labelledby="semaforo-heading" className="bg-white rounded-3xl p-5 shadow-sm ring-1 ring-slate-200">
      <h2 id="semaforo-heading" className="text-lg font-black text-slate-900 leading-tight">
        Semáforo de vencimientos
      </h2>
      <p className="text-[13px] text-slate-500">
        {total === 0 ? 'Todavía no tienes productos con stock' : `De tus ${total} ${total === 1 ? 'producto' : 'productos'} con stock`}
      </p>

      {/* Barra de proporción: de un vistazo, cuánto de la bodega está en cada luz */}
      {total > 0 && (
        <div className="mt-3 flex h-2.5 rounded-full overflow-hidden bg-slate-100 gap-0.5" aria-hidden="true">
          {lights.map((l) =>
            l.count > 0 ? (
              <div key={l.id} className={l.dot} style={{ width: `${(l.count / total) * 100}%` }} />
            ) : null
          )}
        </div>
      )}

      <div className="mt-4 grid grid-cols-3 gap-2.5">
        {lights.map((l) => (
          <button
            key={l.id}
            onClick={() => openProducts(l.filter)}
            aria-label={`${l.count} ${l.label}. Ver productos`}
            className={`min-h-[112px] rounded-2xl ${l.tint} p-3 flex flex-col items-start text-left active:scale-[0.98] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900`}
          >
            <span className={`w-4 h-4 rounded-full ${l.dot} shadow-sm`} aria-hidden="true" />
            <span className="mt-auto text-3xl font-black text-slate-900 tabular-nums leading-none">
              {l.count}
            </span>
            <span className={`mt-1 text-[15px] font-bold leading-tight ${l.text}`}>{l.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
};
