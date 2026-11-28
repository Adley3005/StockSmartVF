import { BodegaProfile, PaymentMethod } from '../types';

export const ALL_PAYMENT_METHODS: PaymentMethod[] = ['Efectivo', 'Yape', 'Plin', 'Fiado'];

/** Perfil de la demo. Lo usan las cuentas creadas antes del registro y el modo local. */
export const DEMO_PROFILE: BodegaProfile = {
  ownerName: 'Don Pepe',
  bodegaName: 'Minimarket Don Pepe',
  paymentMethods: ALL_PAYMENT_METHODS,
  createdAt: '',
  plan: 'pro'
};

/** Limpia lo que escribió la persona: sin espacios de más y con mayúscula inicial. */
export function cleanName(text: string): string {
  const t = text.trim().replace(/\s+/g, ' ');
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
}

/** Nombre de persona: mayúscula en cada palabra, salvo partículas ("rosa de la cruz" → "Rosa de la Cruz"). */
export function cleanPersonName(text: string): string {
  const small = new Set(['de', 'del', 'la', 'las', 'los', 'y']);
  return cleanName(text)
    .split(' ')
    .map((w, i) => (i > 0 && small.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join(' ');
}

/** "Rosa María Quispe" → "Rosa" (para saludar). */
export const firstName = (fullName: string): string => cleanName(fullName).split(' ')[0] ?? '';

/** Iniciales para el avatar: "Rosa Quispe" → "RQ"; "Don Pepe" → "DP". */
export function initialsOf(name: string): string {
  const words = cleanName(name).split(' ').filter(Boolean);
  return ((words[0]?.[0] ?? '?') + (words[1]?.[0] ?? '')).toUpperCase();
}

/** Efectivo siempre va, primero; se respeta el orden habitual del resto. */
export function normalizeMethods(methods: PaymentMethod[]): PaymentMethod[] {
  const set = new Set<PaymentMethod>(['Efectivo', ...methods]);
  return ALL_PAYMENT_METHODS.filter((m) => set.has(m));
}

export function isValidProfile(p: Partial<BodegaProfile> | undefined): p is BodegaProfile {
  return Boolean(p && cleanName(p.ownerName ?? '') && cleanName(p.bodegaName ?? '') && Array.isArray(p.paymentMethods));
}
