import React from 'react';
import { useBodega } from '../../context/BodegaContext';
import { Product } from '../../types';
import { ShoppingCart, ChevronRight } from 'lucide-react';
import { ExpiryTrafficLight } from '../today/ExpiryTrafficLight';
import { TodayTasks } from '../today/TodayTasks';
import { SalesSummary } from '../today/SalesSummary';

interface TodayViewProps {
  onOpenSupplierOrder: () => void;
  onOpenRetireModal: (product: Product) => void;
  onOpenStockCount: () => void;
}

/**
 * Pantalla de inicio. Orden pensado para una persona mayor que atiende con una mano:
 * 1) la acción principal (anotar una venta), 2) el semáforo de vencimientos,
 * 3) hasta 3 tareas del día y 4) cuánto se vendió. Un solo botón primario.
 */
export const TodayView: React.FC<TodayViewProps> = ({ onOpenSupplierOrder, onOpenRetireModal, onOpenStockCount }) => {
  const { setActiveTab, cartItemsCount, acceptedPaymentMethods } = useBodega();
  // "Al contado, Yape o fiado" según lo que acepta la bodega
  const methodsText = acceptedPaymentMethods
    .map((m) => (m === 'Efectivo' ? 'Al contado' : m === 'Fiado' ? 'fiado' : m))
    .join(', ')
    .replace(/, ([^,]+)$/, ' o $1');

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-6">
      <button
        onClick={() => setActiveTab('vender')}
        className="w-full min-h-[80px] rounded-3xl bg-ambar hover:bg-ambar-hover text-espresso px-5 py-4 flex items-center gap-4 text-left shadow-lg shadow-espresso/15 active:scale-[0.99] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
      >
        <span className="w-12 h-12 rounded-2xl bg-espresso/10 flex items-center justify-center shrink-0" aria-hidden="true">
          <ShoppingCart className="w-7 h-7" />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-xl font-black leading-tight">Anotar una venta</span>
          <span className="block text-[14px] text-espresso/80 mt-0.5">
            {cartItemsCount > 0
              ? `Tienes ${cartItemsCount} ${cartItemsCount === 1 ? 'producto' : 'productos'} sin cobrar`
              : methodsText}
          </span>
        </span>
        <ChevronRight className="w-6 h-6 shrink-0" aria-hidden="true" />
      </button>

      <ExpiryTrafficLight />

      <TodayTasks onOpenSupplierOrder={onOpenSupplierOrder} onOpenRetireModal={onOpenRetireModal} onOpenStockCount={onOpenStockCount} />

      <SalesSummary />
    </div>
  );
};
