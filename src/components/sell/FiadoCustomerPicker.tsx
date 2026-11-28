import React, { useState } from 'react';
import { CustomerFiado } from '../../types';
import { Search, AlertCircle, X } from 'lucide-react';
import { formatCurrency } from '../../utils/helpers';

interface FiadoCustomerPickerProps {
  customers: CustomerFiado[];
  selectedCustomerId: string;
  onSelect: (id: string) => void;
  cartTotal: number;
  confirmOverLimit: boolean;
  onConfirmOverLimitChange: (value: boolean) => void;
}

/** Normaliza para buscar sin importar tildes ni mayúsculas ("Peña" = "pena"). */
const normalize = (text: string) =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const debtState = (c: CustomerFiado) => {
  if (c.balance > c.creditLimit) return { label: 'Pasó su tope', tone: 'text-red-800 bg-red-100' };
  if (c.balance >= c.creditLimit * 0.8) return { label: 'Cerca del tope', tone: 'text-amber-900 bg-amber-100' };
  return { label: 'Puede fiar', tone: 'text-green-800 bg-green-100' };
};

/**
 * Elegir a qué vecino se le anota el fiado.
 * - Sin vecino preseleccionado: hay que buscarlo y tocarlo.
 * - Si la compra pasa su tope, se pide una confirmación explícita.
 */
export const FiadoCustomerPicker: React.FC<FiadoCustomerPickerProps> = ({
  customers,
  selectedCustomerId,
  onSelect,
  cartTotal,
  confirmOverLimit,
  onConfirmOverLimitChange
}) => {
  const [query, setQuery] = useState('');
  const selected = customers.find((c) => c.id === selectedCustomerId);

  if (selected) {
    const newBalance = selected.balance + cartTotal;
    const exceeds = newBalance > selected.creditLimit;
    const available = selected.creditLimit - selected.balance;

    return (
      <div className="bg-amber-50 p-4 rounded-2xl border-2 border-amber-300 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-amber-900">Se anota a</p>
            <p className="text-lg font-black text-slate-900 leading-tight truncate">{selected.name}</p>
            <p className="text-[14px] text-slate-600 truncate">{selected.reference}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              onSelect('');
              onConfirmOverLimitChange(false);
            }}
            className="min-h-[44px] px-3 rounded-xl bg-white border border-amber-300 text-slate-900 text-[14px] font-bold shrink-0"
          >
            Cambiar
          </button>
        </div>

        <dl className="text-[15px] space-y-1 pt-2 border-t border-amber-200">
          <div className="flex justify-between">
            <dt className="text-slate-700">Debe ahora</dt>
            <dd className="font-bold tabular-nums">{formatCurrency(selected.balance)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-700">Tope</dt>
            <dd className="font-bold tabular-nums">{formatCurrency(selected.creditLimit)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-700">Con esta compra debe</dt>
            <dd className={`font-black tabular-nums ${exceeds ? 'text-red-700' : 'text-slate-900'}`}>
              {formatCurrency(newBalance)}
            </dd>
          </div>
        </dl>

        {exceeds && (
          <div className="p-3 bg-red-50 border-2 border-red-300 rounded-xl space-y-2">
            <p className="flex items-start gap-2 text-[15px] font-bold text-red-900">
              <AlertCircle className="w-5 h-5 shrink-0 text-red-700 mt-0.5" aria-hidden="true" />
              <span>
                {available > 0
                  ? `Pasa su tope por ${formatCurrency(newBalance - selected.creditLimit)}. Solo le quedaban ${formatCurrency(available)}.`
                  : `Ya pasó su tope. Con esta compra debería ${formatCurrency(newBalance - selected.creditLimit)} de más.`}
              </span>
            </p>
            <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
              <input
                type="checkbox"
                checked={confirmOverLimit}
                onChange={(e) => onConfirmOverLimitChange(e.target.checked)}
                className="w-6 h-6 accent-red-700 shrink-0"
              />
              <span className="text-[15px] font-bold text-slate-900">Sí, anotar igual</span>
            </label>
          </div>
        )}
      </div>
    );
  }

  const q = normalize(query.trim());
  const matches = q
    ? customers.filter((c) => normalize(`${c.name} ${c.reference}`).includes(q))
    : customers;

  return (
    <div className="bg-amber-50 p-4 rounded-2xl border-2 border-amber-300 space-y-3">
      <label htmlFor="buscar-vecino" className="block text-[15px] font-bold text-amber-950">
        ¿A qué vecino se le anota?
      </label>
      <div className="relative">
        <Search className="w-5 h-5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
        <input
          id="buscar-vecino"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Busca por nombre o dirección"
          autoComplete="off"
          className="w-full min-h-[48px] pl-10 pr-11 bg-white text-base rounded-xl border-2 border-amber-300 focus:border-amber-600 outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Borrar búsqueda"
            className="absolute right-0.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {matches.length === 0 ? (
        <p className="text-[15px] text-slate-700 py-2">
          No encontramos a "{query}". Puedes registrarlo en la pestaña Fiados.
        </p>
      ) : (
        <ul className="max-h-64 overflow-y-auto space-y-1.5 -mx-1 px-1" aria-label="Vecinos">
          {matches.map((c) => {
            const state = debtState(c);
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(c.id);
                    onConfirmOverLimitChange(false);
                  }}
                  className="w-full min-h-[60px] px-3 py-2 bg-white rounded-xl border border-amber-200 hover:border-amber-400 active:bg-amber-100 flex items-center gap-3 text-left transition"
                >
                  <span className="flex-1 min-w-0">
                    <span className="block text-base font-bold text-slate-900 truncate">{c.name}</span>
                    <span className="block text-[13px] text-slate-600 truncate">
                      Debe {formatCurrency(c.balance)} de {formatCurrency(c.creditLimit)}
                    </span>
                  </span>
                  <span className={`text-[13px] font-bold px-2 py-1 rounded-lg shrink-0 ${state.tone}`}>
                    {state.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
