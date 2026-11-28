import React, { useState } from 'react';
import { useBodega } from '../../context/BodegaContext';
import { ChevronDown } from 'lucide-react';
import { formatCurrency, formatUnitPlural } from '../../utils/helpers';

/**
 * Resumen de ventas del día: un número grande y, solo si se pide, lo más vendido.
 * Todo se deriva de `sales` en el contexto.
 */
export const SalesSummary: React.FC = () => {
  const { salesTodayTotal, ticketsTodayCount, topProducts } = useBodega();
  const [showTop, setShowTop] = useState(false);

  const average = ticketsTodayCount > 0 ? salesTodayTotal / ticketsTodayCount : 0;
  const top = [...topProducts].sort((a, b) => b.unitsSold - a.unitsSold).slice(0, 5);

  return (
    <section aria-labelledby="ventas-heading" className="bg-white rounded-3xl p-5 shadow-sm ring-1 ring-slate-200">
      <h2 id="ventas-heading" className="text-[15px] font-bold text-slate-600">
        Vendido hoy
      </h2>
      <p className="mt-1 text-4xl font-black text-slate-900 tabular-nums tracking-tight">
        {formatCurrency(salesTodayTotal)}
      </p>
      <p className="mt-1 text-[14px] text-slate-600">
        {ticketsTodayCount === 0
          ? 'Todavía no hay ventas hoy.'
          : `${ticketsTodayCount} ${ticketsTodayCount === 1 ? 'venta' : 'ventas'} · promedio ${formatCurrency(average)}`}
      </p>

      {top.length > 0 && (
        <>
          <button
            onClick={() => setShowTop((v) => !v)}
            aria-expanded={showTop}
            aria-controls="top-vendidos"
            className="mt-4 w-full min-h-[48px] px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-[15px] font-bold flex items-center justify-between transition"
          >
            <span>{showTop ? 'Ocultar lo más vendido' : 'Ver lo más vendido'}</span>
            <ChevronDown className={`w-5 h-5 transition-transform ${showTop ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>

          {showTop && (
            <ol id="top-vendidos" className="mt-3 space-y-1">
              {top.map((item, idx) => (
                <li key={item.product.id} className="flex items-center gap-3 py-2">
                  <span className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 text-[14px] font-black flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span className="flex-1 min-w-0 text-base font-semibold text-slate-900 truncate">
                    {item.product.name}
                  </span>
                  <span className="text-right shrink-0">
                    <span className="block text-[14px] font-bold text-slate-900">
                      {formatUnitPlural(item.unitsSold, item.product.unit)}
                    </span>
                    <span className="block text-[13px] text-slate-500 tabular-nums">
                      {formatCurrency(item.totalSalesSol)}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
};
