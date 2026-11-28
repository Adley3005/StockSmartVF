import React, { useState } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail
} from 'firebase/auth';
import { auth } from '../firebase';
import { Eye, EyeOff } from 'lucide-react';

type Mode = 'entrar' | 'crear' | 'recuperar';

/** Mensajes de Firebase en palabras simples. */
const friendlyError = (code: string): string => {
  switch (code) {
    case 'auth/invalid-email':
      return 'Ese correo no parece válido. Revísalo.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'El correo o la contraseña no coinciden.';
    case 'auth/email-already-in-use':
      return 'Ya hay una cuenta con ese correo. Toca "Entrar".';
    case 'auth/weak-password':
      return 'La contraseña debe tener al menos 6 caracteres.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos. Espera unos minutos y vuelve a probar.';
    case 'auth/network-request-failed':
      return 'Sin internet. La primera vez necesitas conexión para entrar.';
    default:
      return 'No se pudo completar. Inténtalo otra vez.';
  }
};

const inputClass =
  'w-full min-h-[52px] px-4 text-base bg-white rounded-2xl ring-1 ring-slate-300 focus:ring-2 focus:ring-espresso outline-none';

/**
 * Entrar o crear la cuenta de la bodega (correo y contraseña).
 * Pantalla simple: un formulario, un botón principal y textos claros.
 */
export const LoginScreen: React.FC = () => {
  const [mode, setMode] = useState<Mode>('entrar');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const go = (m: Mode) => {
    setMode(m);
    setError(null);
    setNotice(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if (mode === 'entrar') await signInWithEmailAndPassword(auth, email.trim(), password);
      else if (mode === 'crear') await createUserWithEmailAndPassword(auth, email.trim(), password);
      else {
        await sendPasswordResetEmail(auth, email.trim());
        setNotice('Listo. Revisa tu correo para crear una contraseña nueva.');
      }
    } catch (err) {
      setError(friendlyError((err as { code?: string }).code ?? ''));
    } finally {
      setBusy(false);
    }
  };

  const title = mode === 'entrar' ? 'Entra a tu bodega' : mode === 'crear' ? 'Crea tu cuenta' : 'Recupera tu contraseña';
  const cta = mode === 'entrar' ? 'Entrar' : mode === 'crear' ? 'Crear cuenta' : 'Enviar correo';

  return (
    <div className="min-h-screen bg-crema flex items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <img src="/logo-toldo.svg" alt="" className="w-20 h-20 mx-auto" />
          <p className="font-display text-3xl text-espresso">StockSmart</p>
          <p className="font-hand text-2xl text-caramelo-texto">tu bodega en orden</p>
        </div>

        <form onSubmit={submit} className="bg-white rounded-3xl p-5 shadow-sm ring-1 ring-slate-200 space-y-4">
          <h1 className="text-xl text-slate-900">{title}</h1>

          <div className="space-y-1">
            <label htmlFor="login-email" className="block text-[15px] font-bold text-slate-800">
              Correo
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          </div>

          {mode !== 'recuperar' && (
            <div className="space-y-1">
              <label htmlFor="login-password" className="block text-[15px] font-bold text-slate-800">
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'crear' ? 'new-password' : 'current-password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${inputClass} pr-14`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[48px] min-h-[48px] flex items-center justify-center text-slate-500"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {mode === 'crear' && <p className="text-[13px] text-slate-600">Al menos 6 caracteres.</p>}
            </div>
          )}

          {error && (
            <p role="alert" className="p-3 rounded-xl bg-red-50 ring-1 ring-red-300 text-[15px] font-bold text-red-900">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="p-3 rounded-xl bg-green-50 ring-1 ring-green-300 text-[15px] font-bold text-green-900">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[56px] rounded-2xl bg-ambar hover:bg-ambar-hover disabled:opacity-60 text-espresso text-lg font-black transition"
          >
            {busy ? 'Un momento…' : cta}
          </button>

          <div className="flex flex-col items-center gap-1 pt-1">
            {mode === 'entrar' ? (
              <>
                <button type="button" onClick={() => go('crear')} className="min-h-[44px] px-3 text-[15px] font-bold text-slate-900 underline">
                  Es mi primera vez: crear cuenta
                </button>
                <button type="button" onClick={() => go('recuperar')} className="min-h-[44px] px-3 text-[15px] text-slate-600 underline">
                  Olvidé mi contraseña
                </button>
              </>
            ) : (
              <button type="button" onClick={() => go('entrar')} className="min-h-[44px] px-3 text-[15px] font-bold text-slate-900 underline">
                Ya tengo cuenta: entrar
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
