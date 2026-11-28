import React, { useState } from 'react';
import { useBodega } from '../../context/BodegaContext';
import { PaymentMethod } from '../../types';
import { Check } from 'lucide-react';
import { cleanName, cleanPersonName } from '../../domain/profile';

const OPTIONAL_METHODS: PaymentMethod[] = ['Yape', 'Plin', 'Fiado'];

const inputClass =
  'w-full min-h-[52px] px-4 text-base bg-white rounded-2xl ring-1 ring-slate-300 focus:ring-2 focus:ring-espresso outline-none';

/** "Tu bodega" en Ajustes: los mismos datos del registro, editables. */
export const ProfileEditor: React.FC = () => {
  const { profile, updateProfile } = useBodega();
  const [ownerName, setOwnerName] = useState(profile.ownerName);
  const [bodegaName, setBodegaName] = useState(profile.bodegaName);
  const [methods, setMethods] = useState<PaymentMethod[]>(profile.paymentMethods);
  const [error, setError] = useState<string | null>(null);

  const changed =
    cleanPersonName(ownerName) !== profile.ownerName ||
    cleanName(bodegaName) !== profile.bodegaName ||
    [...methods].sort().join() !== [...profile.paymentMethods].sort().join();

  const toggle = (m: PaymentMethod) => setMethods((p) => (p.includes(m) ? p.filter((x) => x !== m) : [...p, m]));

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cleanName(ownerName) || !cleanName(bodegaName)) {
      setError('Escribe tu nombre y el de tu bodega.');
      return;
    }
    setError(null);
    updateProfile({ ownerName, bodegaName, paymentMethods: methods });
  };

  return (
    <form onSubmit={save} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
      <p className="text-base font-bold text-slate-900">Tu bodega</p>

      <div className="space-y-1">
        <label htmlFor="pf-owner" className="block text-[14px] font-bold text-slate-700">Tu nombre</label>
        <input id="pf-owner" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className={inputClass} />
      </div>
      <div className="space-y-1">
        <label htmlFor="pf-bodega" className="block text-[14px] font-bold text-slate-700">Nombre de la bodega</label>
        <input id="pf-bodega" value={bodegaName} onChange={(e) => setBodegaName(e.target.value)} className={inputClass} />
      </div>

      <fieldset className="space-y-1.5">
        <legend className="text-[14px] font-bold text-slate-700">Te pagan con (efectivo siempre)</legend>
        <div className="flex flex-wrap gap-2">
          {OPTIONAL_METHODS.map((m) => {
            const on = methods.includes(m);
            return (
              <button
                key={m}
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => toggle(m)}
                className={`min-h-[48px] px-4 rounded-2xl text-[15px] font-bold flex items-center gap-2 transition ${
                  on ? 'bg-espresso text-white' : 'bg-white ring-1 ring-slate-300 text-slate-800'
                }`}
              >
                {on && <Check className="w-4 h-4" aria-hidden="true" />}
                {m}
              </button>
            );
          })}
        </div>
        {!methods.includes('Fiado') && (
          <p className="text-[13px] text-slate-600">Sin fiado, la pestaña Fiados no aparece. Tus datos de fiados no se borran.</p>
        )}
      </fieldset>

      {error && (
        <p role="alert" className="p-2.5 rounded-xl bg-red-50 ring-1 ring-red-300 text-[14px] font-bold text-red-900">{error}</p>
      )}

      <button
        type="submit"
        disabled={!changed}
        className="w-full min-h-[52px] rounded-2xl bg-ambar hover:bg-ambar-hover disabled:bg-slate-200 disabled:text-slate-500 text-espresso text-base font-black transition"
      >
        {changed ? 'Guardar cambios' : 'Sin cambios'}
      </button>
    </form>
  );
};
