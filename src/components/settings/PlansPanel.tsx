import React, { useState } from 'react';
import { useBodega } from '../../context/BodegaContext';
import { Check, X, Sparkles, Info } from 'lucide-react';
import { Billing, LAUNCH_PROMO_LABEL, PLANS, Plan, planById, planPrice, planRank } from '../../domain/plans';

const price = (n: number) => (Number.isInteger(n) ? `S/ ${n}` : `S/ ${n.toFixed(2)}`);

/**
 * Planes y suscripción, al estilo de los planes de apps conocidas:
 * tres opciones lado a lado (una debajo de otra en el celular), precio mensual o anual
 * con descuento, el plan recomendado destacado y el plan actual marcado.
 * Sin cobros reales todavía: elegir otro plan lo explica en vez de simular un pago.
 */
export const PlansPanel: React.FC = () => {
  const { currentPlan } = useBodega();
  const [billing, setBilling] = useState<Billing>('mensual');
  const [notice, setNotice] = useState<string | null>(null);

  const current = planById(currentPlan);

  const choose = (plan: Plan) => {
    const action = planRank(plan.id) > planRank(currentPlan) ? 'mejorar' : 'cambiar';
    setNotice(
      `Todavía no se puede ${action} de plan desde la app: es una versión de prueba y no hay cobros. ` +
        `Seguirás con ${current.name}.`
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-xl font-display text-slate-900">Elige el plan para tu bodega</p>
          <p className="text-[15px] text-slate-600">
            Tu plan: <strong className="text-slate-900">{current.name}</strong>
          </p>
        </div>

        {/* Mensual / anual */}
        <div role="radiogroup" aria-label="Forma de pago" className="inline-flex p-1 rounded-2xl bg-slate-100 self-start">
          {(['mensual', 'anual'] as Billing[]).map((b) => (
            <button
              key={b}
              role="radio"
              aria-checked={billing === b}
              onClick={() => setBilling(b)}
              className={`min-h-[44px] px-4 rounded-xl text-[15px] font-bold transition ${
                billing === b ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {b === 'mensual' ? 'Mensual' : (
                <>
                  Anual <span className="text-semaforo-verde">· 2 meses gratis</span>
                </>
              )}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <p role="status" className="flex items-start gap-2 p-3 rounded-2xl bg-amber-50 ring-1 ring-amber-300 text-[15px] text-amber-950">
          <Info className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          {notice}
        </p>
      )}

      <div className="grid gap-3 md:grid-cols-3 items-stretch">
        {PLANS.map((plan) => {
          const isCurrent = plan.id === currentPlan;
          const isUpgrade = planRank(plan.id) > planRank(currentPlan);
          const { amount, regular, percentOff } = planPrice(plan, billing);
          const yearly = planPrice(plan, 'anual');

          return (
            <section
              key={plan.id}
              aria-label={plan.name}
              className={`relative flex flex-col rounded-3xl p-5 pt-6 bg-white transition ${
                plan.recommended ? 'ring-2 ring-ambar shadow-lg shadow-espresso/10' : 'ring-1 ring-slate-200'
              } ${isCurrent ? 'bg-emerald-50/40' : ''}`}
            >
              {/* Etiquetas arriba de la tarjeta */}
              <div className="absolute -top-3 left-5 flex gap-1.5">
                {plan.recommended && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-ambar text-espresso text-[13px] font-black">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    Recomendado
                  </span>
                )}
                {isCurrent && (
                  <span className="px-2.5 py-0.5 rounded-full bg-semaforo-verde text-white text-[13px] font-black">
                    Tu plan actual
                  </span>
                )}
              </div>

              <h3 className="text-lg text-slate-900">{plan.name}</h3>
              <p className="text-[14px] text-slate-600 min-h-[2.6em]">{plan.tagline}</p>

              <div className="mt-3">
                {plan.monthly === 0 ? (
                  <>
                    <p className="font-display text-4xl text-slate-900">Gratis</p>
                    <p className="text-[14px] text-slate-600">Para siempre</p>
                  </>
                ) : (
                  <>
                    {regular !== undefined && (
                      <p className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="px-2 py-0.5 rounded-full bg-semaforo-rojo text-white text-[13px] font-black">
                          −{percentOff}%
                        </span>
                        <span className="text-[14px] font-bold text-cacao">{LAUNCH_PROMO_LABEL}</span>
                      </p>
                    )}
                    <p className="text-slate-900 flex flex-wrap items-baseline gap-x-2">
                      {regular !== undefined && (
                        <s className="text-xl text-slate-500 tabular-nums">
                          <span className="sr-only">Antes </span>
                          {price(regular)}
                        </s>
                      )}
                      <span>
                        <span className="font-display text-4xl tabular-nums">
                          {regular !== undefined && <span className="sr-only">Ahora </span>}
                          {price(amount)}
                        </span>
                        <span className="text-[15px] text-slate-600"> / {billing === 'mensual' ? 'mes' : 'año'}</span>
                      </span>
                    </p>
                    <p className="text-[14px] text-slate-600">
                      {billing === 'anual'
                        ? `Equivale a ${price(Math.round((amount / 12) * 100) / 100)} al mes`
                        : `O ${price(yearly.amount)} al año`}
                    </p>
                  </>
                )}
              </div>

              <ul className="mt-4 space-y-2 flex-1">
                {plan.features.map((f) => (
                  <li key={f.text} className="flex items-start gap-2.5 text-[15px] leading-snug">
                    {f.included ? (
                      <Check className="w-5 h-5 shrink-0 text-semaforo-verde mt-0.5" aria-label="Incluye" />
                    ) : (
                      <X className="w-5 h-5 shrink-0 text-slate-400 mt-0.5" aria-label="No incluye" />
                    )}
                    <span className={f.included ? 'text-slate-900' : 'text-slate-500'}>{f.text}</span>
                  </li>
                ))}
              </ul>

              <button
                onClick={() => !isCurrent && choose(plan)}
                disabled={isCurrent}
                className={`mt-5 w-full min-h-[52px] rounded-2xl text-base font-black transition ${
                  isCurrent
                    ? 'bg-slate-100 text-slate-500 cursor-default'
                    : isUpgrade
                      ? 'bg-ambar hover:bg-ambar-hover text-espresso active:scale-[0.98]'
                      : 'bg-white ring-1 ring-slate-300 hover:ring-slate-400 text-slate-900 active:scale-[0.98]'
                }`}
              >
                {isCurrent ? 'Tu plan actual' : isUpgrade ? `Mejorar a ${plan.name}` : `Cambiar a ${plan.name}`}
              </button>
            </section>
          );
        })}
      </div>

      <p className="text-[14px] text-slate-600 text-center">
        Precios en soles. Puedes cambiar o cancelar tu plan cuando quieras.
      </p>
    </div>
  );
};
