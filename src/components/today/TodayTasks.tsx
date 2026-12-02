import React from 'react';
import { useBodega } from '../../context/BodegaContext';
import { Product } from '../../types';
import { Ban, Truck, Users, CheckCircle2, ChevronRight, ClipboardCheck } from 'lucide-react';
import { getExpiryDetails, getStockStatus, getTodayISO } from '../../utils/helpers';
import { daysSinceCount, shouldRemindCount } from '../../domain/stockCount';

interface TodayTasksProps {
  onOpenSupplierOrder: () => void;
  onOpenRetireModal: (product: Product) => void;
  onOpenStockCount: () => void;
}

interface Task {
  id: string;
  icon: React.ReactNode;
  iconTone: string;
  title: string;
  detail: string;
  actionLabel: string;
  onAction: () => void;
}

const listNames = (names: string[], max = 2): string => {
  const shown = names.slice(0, max).join(', ');
  const rest = names.length - max;
  return rest > 0 ? `${shown} y ${rest} más` : shown;
};

/**
 * "Para hoy": como máximo 3 tareas, una por tipo de acción (retirar, reponer, cobrar, contar).
 * Contar es lo menos urgente: solo aparece si queda lugar.
 * Cada fila es un solo botón grande. Lo que ya muestra el semáforo no se repite aquí.
 */
export const TodayTasks: React.FC<TodayTasksProps> = ({ onOpenSupplierOrder, onOpenRetireModal, onOpenStockCount }) => {
  const { products, customers, setActiveTab, setInventoryFilterInitial, lastStockCountDay } = useBodega();

  const expired = products.filter((p) => p.stock > 0 && getExpiryDetails(p).status === 'Vencido');
  const toRestock = products.filter((p) => getStockStatus(p) !== 'OK');
  const overLimit = customers.filter((c) => c.balance > c.creditLimit);

  const tasks: Task[] = [];

  if (expired.length > 0) {
    tasks.push({
      id: 'retirar',
      icon: <Ban className="w-6 h-6" />,
      iconTone: 'bg-red-100 text-[#C8372D]',
      title: expired.length === 1 ? 'Retira 1 producto vencido' : `Retira ${expired.length} productos vencidos`,
      detail: listNames(expired.map((p) => p.name)),
      actionLabel: 'Retirar',
      onAction: () => {
        if (expired.length === 1) {
          onOpenRetireModal(expired[0]);
        } else {
          setInventoryFilterInitial('vencidos');
          setActiveTab('productos');
        }
      }
    });
  }

  if (toRestock.length > 0) {
    tasks.push({
      id: 'reponer',
      icon: <Truck className="w-6 h-6" />,
      iconTone: 'bg-amber-100 text-amber-800',
      title: toRestock.length === 1 ? 'Repón 1 producto' : `Repón ${toRestock.length} productos`,
      detail: listNames(toRestock.map((p) => p.name)),
      actionLabel: 'Pedir',
      onAction: onOpenSupplierOrder
    });
  }

  if (overLimit.length > 0) {
    tasks.push({
      id: 'cobrar',
      icon: <Users className="w-6 h-6" />,
      iconTone: 'bg-rose-100 text-rose-800',
      title: overLimit.length === 1 ? '1 vecino pasó su tope' : `${overLimit.length} vecinos pasaron su tope`,
      detail: listNames(overLimit.map((c) => c.name)),
      actionLabel: 'Cobrar',
      onAction: () => setActiveTab('fiados')
    });
  }

  if (tasks.length < 3 && shouldRemindCount(lastStockCountDay, getTodayISO())) {
    const days = daysSinceCount(lastStockCountDay, getTodayISO());
    tasks.push({
      id: 'contar',
      icon: <ClipboardCheck className="w-6 h-6" />,
      iconTone: 'bg-slate-100 text-cacao',
      title: 'Cuenta lo que tienes',
      detail: days === null ? 'Así el sistema dice lo mismo que tu estante' : `Hace ${days} días que no cuentas`,
      actionLabel: 'Contar',
      onAction: onOpenStockCount
    });
  }

  return (
    <section aria-labelledby="tareas-heading" className="space-y-2.5">
      <h2 id="tareas-heading" className="px-1 text-lg font-black text-slate-900">
        Para hoy
      </h2>

      {tasks.length === 0 ? (
        <div className="bg-white rounded-3xl p-5 ring-1 ring-slate-200 flex items-center gap-3">
          <CheckCircle2 className="w-8 h-8 text-[#4C8A4F] shrink-0" aria-hidden="true" />
          <div>
            <p className="font-hand text-2xl text-caramelo-texto leading-none">¡Todo en orden!</p>
            <p className="text-[14px] text-slate-600">No hay nada pendiente por ahora.</p>
          </div>
        </div>
      ) : (
        <ul className="bg-white rounded-3xl ring-1 ring-slate-200 shadow-sm divide-y divide-slate-100 overflow-hidden">
          {tasks.map((task) => (
            <li key={task.id}>
              <button
                onClick={task.onAction}
                className="w-full min-h-[76px] px-4 py-3 flex items-center gap-3.5 text-left hover:bg-slate-50 active:bg-slate-100 transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-slate-900"
              >
                <span className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${task.iconTone}`} aria-hidden="true">
                  {task.icon}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-base font-bold text-slate-900 leading-snug">{task.title}</span>
                  <span className="block text-[14px] text-slate-600 truncate">{task.detail}</span>
                </span>
                <span className="flex items-center gap-0.5 text-[15px] font-bold text-slate-900 shrink-0">
                  {task.actionLabel}
                  <ChevronRight className="w-5 h-5 text-slate-400" aria-hidden="true" />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
