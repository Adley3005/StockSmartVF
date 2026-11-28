import React, { useState } from 'react';
import { ArrowLeft, Check, Banknote, Smartphone, BookOpen, Package, Sparkles, Store } from 'lucide-react';
import { BodegaProfile, PaymentMethod } from '../types';
import { cleanName, cleanPersonName, firstName, normalizeMethods } from '../domain/profile';
import type { StartChoice } from '../data/starters';

interface OnboardingProps {
  /** Nombre que ya conocemos (por ejemplo, el de la cuenta de Google). */
  defaultOwnerName?: string;
  onComplete: (profile: BodegaProfile, start: StartChoice) => void;
}

const TOTAL_STEPS = 4;

const PAYMENT_OPTIONS: { id: PaymentMethod; title: string; detail: string; icon: React.ReactNode }[] = [
  { id: 'Yape', title: 'Yape', detail: 'Te pagan desde el celular', icon: <Smartphone className="w-6 h-6" /> },
  { id: 'Plin', title: 'Plin', detail: 'Te pagan desde el celular', icon: <Smartphone className="w-6 h-6" /> },
  { id: 'Fiado', title: 'Fiado', detail: 'Anotas lo que te deben los vecinos', icon: <BookOpen className="w-6 h-6" /> }
];

const START_OPTIONS: { id: StartChoice; title: string; detail: string; icon: React.ReactNode; badge?: string }[] = [
  {
    id: 'tipicos',
    title: 'Con productos típicos',
    detail: '48 productos comunes de bodega ya cargados. Solo indicas cuánto tienes.',
    icon: <Package className="w-6 h-6" />,
    badge: 'Recomendado'
  },
  {
    id: 'vacio',
    title: 'Desde cero',
    detail: 'Agregas tus productos uno por uno.',
    icon: <Store className="w-6 h-6" />
  },
  {
    id: 'demo',
    title: 'Con datos de prueba',
    detail: 'Una bodega de ejemplo con ventas y vecinos, para practicar. La puedes borrar en Ajustes.',
    icon: <Sparkles className="w-6 h-6" />
  }
];

const inputClass =
  'w-full min-h-[60px] px-4 text-lg bg-white rounded-2xl ring-2 ring-slate-300 focus:ring-espresso outline-none';

/**
 * Registro de una bodega nueva, pensado para personas mayores:
 * una pregunta por pantalla, textos cortos, botones grandes, se puede volver atrás
 * y el progreso siempre se ve ("Paso 2 de 4"). Nada se guarda hasta el final.
 */
export const Onboarding: React.FC<OnboardingProps> = ({ defaultOwnerName = '', onComplete }) => {
  const [step, setStep] = useState(0); // 0 = bienvenida, 1–4 = pasos, 5 = listo
  const [ownerName, setOwnerName] = useState(cleanName(defaultOwnerName));
  const [bodegaName, setBodegaName] = useState('');
  const [methods, setMethods] = useState<PaymentMethod[]>(['Efectivo', 'Yape', 'Plin', 'Fiado']);
  const [start, setStart] = useState<StartChoice>('tipicos');
  const [error, setError] = useState<string | null>(null);

  const first = firstName(ownerName);

  const next = () => {
    setError(null);
    if (step === 1 && !cleanName(ownerName)) return setError('Escribe tu nombre para continuar.');
    if (step === 2 && !cleanName(bodegaName)) return setError('Escribe el nombre de tu bodega.');
    setStep((s) => s + 1);
  };

  const back = () => {
    setError(null);
    setStep((s) => Math.max(0, s - 1));
  };

  const toggleMethod = (m: PaymentMethod) =>
    setMethods((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));

  const finish = () =>
    onComplete(
      {
        ownerName: cleanPersonName(ownerName),
        bodegaName: cleanName(bodegaName),
        paymentMethods: normalizeMethods(methods),
        createdAt: new Date().toISOString(),
        // Las cuentas nuevas empiezan en el plan gratuito
        plan: 'gratis'
      },
      start
    );

  // ---------- Bienvenida ----------
  if (step === 0) {
    return (
      <Screen>
        <div key="bienvenida" className="animate-rise flex-1 flex flex-col items-center justify-center text-center gap-5">
          <img src="/logo-toldo.svg" alt="" className="w-28 h-28" />
          <p className="font-hand text-3xl text-caramelo-texto">¡Hola{first ? `, ${first}` : ''}!</p>
          <h1 className="text-4xl text-espresso leading-tight">Te damos la bienvenida a StockSmart</h1>
          <p className="text-lg text-slate-700 max-w-xs">
            Vamos a preparar tu bodega. Son <strong>4 preguntas cortas</strong>.
          </p>
        </div>
        <PrimaryButton onClick={() => setStep(1)}>Empezar</PrimaryButton>
      </Screen>
    );
  }

  // ---------- Listo ----------
  if (step === 5) {
    const chosen = START_OPTIONS.find((o) => o.id === start)!;
    return (
      <Screen>
        <div key="listo" className="animate-rise flex-1 flex flex-col items-center justify-center text-center gap-5">
          <span className="w-24 h-24 rounded-full bg-semaforo-verde text-white flex items-center justify-center shadow-lg">
            <Check className="w-14 h-14" strokeWidth={3} />
          </span>
          <h1 className="text-4xl text-espresso">¡Listo, {firstName(cleanPersonName(ownerName))}!</h1>
          <p className="font-hand text-3xl text-caramelo-texto">{cleanName(bodegaName)} ya está abierta</p>
          <ul className="w-full max-w-sm text-left bg-white rounded-3xl ring-1 ring-slate-200 divide-y divide-slate-100">
            <SummaryRow label="Te pagan con" value={normalizeMethods(methods).join(', ')} />
            <SummaryRow label="Empiezas" value={chosen.title.toLowerCase()} />
          </ul>
          <p className="text-[15px] text-slate-600">Puedes cambiar todo esto cuando quieras en Ajustes.</p>
        </div>
        <PrimaryButton onClick={finish}>Entrar a mi bodega</PrimaryButton>
      </Screen>
    );
  }

  // ---------- Pasos 1 a 4 ----------
  return (
    <Screen>
      <div className="flex items-center gap-3">
        <button
          onClick={back}
          aria-label="Volver al paso anterior"
          className="min-w-[48px] min-h-[48px] rounded-2xl flex items-center justify-center text-espresso hover:bg-white/70"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>
        <div className="flex-1">
          <p className="text-[15px] font-bold text-slate-700">
            Paso {step} de {TOTAL_STEPS}
          </p>
          <div className="mt-1.5 grid grid-cols-4 gap-1.5" aria-hidden="true">
            {Array.from({ length: TOTAL_STEPS }, (_, i) => (
              <span
                key={i}
                className={`h-2 rounded-full transition-colors duration-300 ${i < step ? 'bg-ambar' : 'bg-slate-200'}`}
              />
            ))}
          </div>
        </div>
      </div>

      <form
        key={step}
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
        className="animate-rise flex-1 flex flex-col gap-5 pt-6"
        noValidate
      >
        {step === 1 && (
          <>
            <Question title="¿Cómo te llamas?" hint="Así te saludaremos en la app." htmlFor="ob-nombre" />
            <input
              id="ob-nombre"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Ej.: Rosa Quispe"
              autoComplete="name"
              autoFocus
              className={inputClass}
            />
          </>
        )}

        {step === 2 && (
          <>
            <Question title="¿Cómo se llama tu bodega?" hint="El nombre que ven tus vecinos." htmlFor="ob-bodega" />
            <input
              id="ob-bodega"
              value={bodegaName}
              onChange={(e) => setBodegaName(e.target.value)}
              placeholder={`Ej.: Bodega ${first || 'Rosita'}`}
              autoComplete="organization"
              autoFocus
              className={inputClass}
            />
            {first && !bodegaName && (
              <div className="flex flex-wrap gap-2">
                <span className="w-full text-[15px] text-slate-600">O toca una idea:</span>
                {[`Bodega ${first}`, `Minimarket ${first}`].map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => setBodegaName(idea)}
                    className="min-h-[48px] px-4 rounded-2xl bg-white ring-1 ring-slate-300 hover:ring-espresso text-base font-bold text-slate-900"
                  >
                    {idea}
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <Question title="¿Cómo te pagan?" hint="Toca para marcar o desmarcar. Puedes elegir varias." />
            <div className="space-y-2.5">
              <OptionCard
                selected
                locked
                icon={<Banknote className="w-6 h-6" />}
                title="Efectivo"
                detail="Siempre incluido"
              />
              {PAYMENT_OPTIONS.map((o) => (
                <OptionCard
                  key={o.id}
                  selected={methods.includes(o.id)}
                  onClick={() => toggleMethod(o.id)}
                  icon={o.icon}
                  title={o.title}
                  detail={o.detail}
                  multi
                />
              ))}
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <Question title="¿Cómo quieres empezar?" hint="Elige una opción." />
            <div className="space-y-2.5" role="radiogroup" aria-label="Cómo empezar">
              {START_OPTIONS.map((o) => (
                <OptionCard
                  key={o.id}
                  selected={start === o.id}
                  onClick={() => setStart(o.id)}
                  icon={o.icon}
                  title={o.title}
                  detail={o.detail}
                  badge={o.badge}
                />
              ))}
            </div>
          </>
        )}

        {error && (
          <p role="alert" className="p-3 rounded-2xl bg-red-50 ring-1 ring-red-300 text-base font-bold text-red-900">
            {error}
          </p>
        )}

        <div className="mt-auto pt-4">
          <PrimaryButton type="submit">{step === TOTAL_STEPS ? 'Terminar' : 'Siguiente'}</PrimaryButton>
        </div>
      </form>
    </Screen>
  );
};

// ---------- Piezas ----------

const Screen: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen bg-crema flex justify-center">
    <div className="w-full max-w-md min-h-screen flex flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      {children}
    </div>
  </div>
);

const PrimaryButton: React.FC<{ children: React.ReactNode; onClick?: () => void; type?: 'button' | 'submit' }> = ({
  children,
  onClick,
  type = 'button'
}) => (
  <button
    type={type}
    onClick={onClick}
    className="w-full min-h-[64px] rounded-3xl bg-ambar hover:bg-ambar-hover active:scale-[0.98] text-espresso text-xl font-black shadow-lg shadow-espresso/10 transition"
  >
    {children}
  </button>
);

const Question: React.FC<{ title: string; hint: string; htmlFor?: string }> = ({ title, hint, htmlFor }) => (
  <div className="space-y-1.5">
    {htmlFor ? (
      <label htmlFor={htmlFor} className="block font-display text-3xl text-espresso leading-tight">
        {title}
      </label>
    ) : (
      <h1 className="text-3xl text-espresso leading-tight">{title}</h1>
    )}
    <p className="text-lg text-slate-700">{hint}</p>
  </div>
);

const OptionCard: React.FC<{
  selected: boolean;
  onClick?: () => void;
  icon: React.ReactNode;
  title: string;
  detail: string;
  badge?: string;
  locked?: boolean;
  multi?: boolean;
}> = ({ selected, onClick, icon, title, detail, badge, locked, multi }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={locked}
    role={multi ? 'checkbox' : locked ? undefined : 'radio'}
    aria-checked={locked ? undefined : selected}
    className={`w-full min-h-[76px] p-4 rounded-3xl flex items-center gap-4 text-left transition-all duration-200 ${
      selected ? 'bg-white ring-2 ring-espresso shadow-md' : 'bg-white/70 ring-1 ring-slate-300 hover:ring-slate-400'
    } ${locked ? 'cursor-default' : 'active:scale-[0.98]'}`}
  >
    <span
      className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
        selected ? 'bg-ambar text-espresso' : 'bg-slate-100 text-slate-600'
      }`}
      aria-hidden="true"
    >
      {icon}
    </span>
    <span className="flex-1 min-w-0">
      <span className="flex items-center gap-2 flex-wrap">
        <span className="text-lg font-bold text-slate-900">{title}</span>
        {badge && (
          <span className="text-[13px] font-bold px-2 py-0.5 rounded-lg bg-green-100 text-green-800">{badge}</span>
        )}
      </span>
      <span className="block text-[15px] text-slate-600 leading-snug">{detail}</span>
    </span>
    <span
      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
        selected ? 'bg-espresso text-white' : 'ring-2 ring-slate-300'
      }`}
      aria-hidden="true"
    >
      {selected && <Check className="w-5 h-5" strokeWidth={3} />}
    </span>
  </button>
);

const SummaryRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <li className="flex justify-between gap-3 px-4 py-3 text-base">
    <span className="text-slate-600">{label}</span>
    <span className="font-bold text-slate-900 text-right">{value}</span>
  </li>
);
