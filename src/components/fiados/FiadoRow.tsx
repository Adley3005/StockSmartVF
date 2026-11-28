import React, { useState } from 'react';
import { CustomerFiado } from '../../types';
import { ChevronDown, Coins, Send, BookOpen, MapPin, Phone, Eye, EyeOff } from 'lucide-react';
import {
  formatCurrency,
  maskPhone,
  formatDateShort,
  getFiadoStatus,
  getCustomerLastPaymentDays
} from '../../utils/helpers';

interface FiadoRowProps {
  customer: CustomerFiado;
  expanded: boolean;
  onToggle: () => void;
  onAbono: () => void;
  onWhatsApp: () => void;
  onOpenLibreta: () => void;
}

const TONES = {
  'Pasó su tope': { square: 'bg-red-100 text-red-800', badge: 'bg-red-600 text-white', bar: 'bg-semaforo-rojo', amount: 'text-red-700' },
  'Cerca del tope': { square: 'bg-amber-100 text-amber-900', badge: 'bg-amber-100 text-amber-900', bar: 'bg-semaforo-ambar', amount: 'text-slate-900' },
  'Al día': { square: 'bg-green-100 text-green-800', badge: '', bar: 'bg-semaforo-verde', amount: 'text-slate-900' },
  'Sin deuda': { square: 'bg-slate-100 text-slate-700', badge: '', bar: 'bg-semaforo-verde', amount: 'text-slate-500' }
} as const;

/** Iniciales sin tratamientos ("Doña Carmen Rosa" → "CR"). */
const initials = (name: string) => {
  const skip = /^(don|doña|sra\.?|sr\.?|señora|señor|profesora?|prof\.?)$/i;
  const words = name.replace(/['"]/g, '').split(/\s+/).filter((w) => w && !skip.test(w));
  return (words[0]?.[0] ?? '?').toUpperCase() + (words[1]?.[0] ?? '').toUpperCase();
};

/**
 * Fila de un vecino en el cuaderno: a simple vista cuánto debe y si pasó su tope.
 * Al tocarla muestra tope, último abono, últimos movimientos, teléfono y acciones.
 */
export const FiadoRow: React.FC<FiadoRowProps> = ({ customer, expanded, onToggle, onAbono, onWhatsApp, onOpenLibreta }) => {
  const [showPhone, setShowPhone] = useState(false);
  const status = getFiadoStatus(customer);
  const tone = TONES[status];
  const used = Math.min(100, Math.round((customer.balance / Math.max(1, customer.creditLimit)) * 100));
  const available = customer.creditLimit - customer.balance;
  const lastPayment = customer.movements.some((m) => m.amount < 0) ? getCustomerLastPaymentDays(customer) : null;
  const recent = customer.movements.filter((m) => m.amount !== 0).slice(0, 3);

  return (
    <li
      className={`bg-white rounded-3xl transition-shadow ${
        expanded ? 'ring-2 ring-espresso shadow-lg shadow-espresso/10' : 'ring-1 ring-slate-200'
      }`}
    >
      <button
        onClick={onToggle}
        aria-expanded={expanded}
        className="w-full min-h-[76px] px-3.5 py-3 flex items-center gap-3 text-left rounded-3xl focus-visible:outline-2 focus-visible:outline-espresso"
      >
        <span
          className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 font-display text-lg ${tone.square}`}
          aria-hidden="true"
        >
          {initials(customer.name)}
        </span>

        <span className="flex-1 min-w-0">
          <span className="block text-base font-bold text-slate-900 leading-snug truncate">{customer.name}</span>
          <span className="flex flex-wrap items-center gap-1.5 mt-1">
            {tone.badge ? (
              <span className={`text-[13px] font-bold px-2 py-0.5 rounded-lg ${tone.badge}`}>{status}</span>
            ) : (
              <span className="text-[14px] text-slate-600">{status}</span>
            )}
            <span className="text-[14px] text-slate-500 truncate">de {formatCurrency(customer.creditLimit)}</span>
          </span>
        </span>

        <span className="flex items-center gap-1 shrink-0">
          <span className={`font-display text-xl tabular-nums ${tone.amount}`}>{formatCurrency(customer.balance)}</span>
          <ChevronDown
            className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </span>
      </button>

      {/* Barra del tope: siempre visible, fina */}
      <div className="px-4 -mt-1 pb-3" aria-hidden="true">
        <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
          <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${used}%` }} />
        </div>
      </div>

      {expanded && (
        <div className="animate-rise px-4 pb-4 space-y-4">
          <dl className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-slate-50 p-3">
              <dt className="text-[13px] text-slate-600">Puede fiar todavía</dt>
              <dd className={`font-display text-xl tabular-nums ${available < 0 ? 'text-red-700' : 'text-slate-900'}`}>
                {available < 0 ? 'Nada' : formatCurrency(available)}
              </dd>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3">
              <dt className="text-[13px] text-slate-600">Último abono</dt>
              <dd className="font-display text-xl text-slate-900">
                {lastPayment === null ? 'Nunca' : lastPayment === 0 ? 'Hoy' : `Hace ${lastPayment} ${lastPayment === 1 ? 'día' : 'días'}`}
              </dd>
            </div>
          </dl>

          <div className="space-y-1 text-[15px] text-slate-700">
            {customer.reference && (
            <p className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              {customer.reference}
            </p>
            )}
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              {customer.phone ? (
                <>
              <span className="font-mono">{showPhone ? customer.phone : maskPhone(customer.phone)}</span>
              <button
                onClick={() => setShowPhone((v) => !v)}
                aria-label={showPhone ? 'Ocultar teléfono' : 'Mostrar teléfono'}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                {showPhone ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
                </>
              ) : (
                <span className="text-slate-500 py-2.5">Sin celular</span>
              )}
            </div>
          </div>

          {recent.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[14px] text-slate-600">Últimos movimientos</p>
              <ul className="rounded-2xl bg-slate-50 divide-y divide-slate-200 overflow-hidden">
                {recent.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 px-3 py-2.5">
                    <span className="text-[13px] text-slate-500 w-16 shrink-0">{formatDateShort(m.date).slice(0, 6)}</span>
                    <span className="flex-1 min-w-0 text-[14px] text-slate-800 truncate">
                      {m.amount < 0 ? `Abonó${m.method ? ` (${m.method})` : ''}` : m.description}
                    </span>
                    <span
                      className={`text-[15px] font-bold tabular-nums shrink-0 ${m.amount < 0 ? 'text-green-700' : 'text-slate-900'}`}
                    >
                      {m.amount < 0 ? '−' : '+'}
                      {formatCurrency(Math.abs(m.amount))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-2">
            <button
              onClick={onAbono}
              disabled={customer.balance <= 0}
              className="w-full min-h-[52px] rounded-2xl bg-ambar hover:bg-ambar-hover disabled:bg-slate-200 disabled:text-slate-500 text-espresso text-base font-black flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <Coins className="w-5 h-5" aria-hidden="true" />
              {customer.balance <= 0 ? 'No debe nada' : 'Registrar abono'}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={onWhatsApp}
                disabled={customer.balance <= 0}
                className="min-h-[52px] rounded-2xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-900 text-[15px] font-bold flex items-center justify-center gap-2"
              >
                <Send className="w-5 h-5" aria-hidden="true" />
                Avisar
              </button>
              <button
                onClick={onOpenLibreta}
                className="min-h-[52px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-[15px] font-bold flex items-center justify-center gap-2"
              >
                <BookOpen className="w-5 h-5" aria-hidden="true" />
                Libreta
              </button>
            </div>
          </div>
        </div>
      )}
    </li>
  );
};
