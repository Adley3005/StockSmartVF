/**
 * Planes de suscripción de StockSmart.
 * ÚNICO lugar donde se definen nombres, precios y lo que incluye cada plan:
 * si cambian (por ejemplo, según el documento del curso), se edita solo aquí.
 *
 * Por ahora es informativo: no hay cobros reales ni se bloquean funciones.
 */

export type PlanId = 'gratis' | 'basico' | 'pro';

export interface PlanFeature {
  text: string;
  included: boolean;
}

export interface Plan {
  id: PlanId;
  name: string;
  tagline: string;
  /** Soles al mes. 0 = gratis. */
  monthly: number;
  /** Soles al año (con descuento). */
  yearly: number;
  recommended?: boolean;
  features: PlanFeature[];
}

/** Pagando un año se regalan 2 meses (se paga 10 de 12). */
const yearOf = (monthly: number) => monthly * 10;

export const PLANS: Plan[] = [
  {
    id: 'gratis',
    name: 'Bodega Inicial',
    tagline: 'Para empezar a ordenar tu bodega',
    monthly: 0,
    yearly: 0,
    features: [
      { text: 'Vender y cobrar (efectivo, Yape y Plin)', included: true },
      { text: 'Semáforo de vencimientos', included: true },
      { text: 'Hasta 50 productos', included: true },
      { text: 'Cuaderno de fiados hasta 5 vecinos', included: true },
      { text: 'Funciona sin internet y guarda en la nube', included: true },
      { text: 'Avisos de deuda por WhatsApp', included: false },
      { text: 'Pedido sugerido al proveedor', included: false },
      { text: 'Soporte por WhatsApp', included: false }
    ]
  },
  {
    id: 'basico',
    name: 'Bodega Básica',
    tagline: 'Todo tu inventario, sin límites',
    monthly: 19,
    yearly: yearOf(19),
    features: [
      { text: 'Todo lo de Bodega Inicial', included: true },
      { text: 'Productos ilimitados', included: true },
      { text: 'Cuaderno de fiados sin límite de vecinos', included: true },
      { text: 'Avisos de deuda por WhatsApp', included: true },
      { text: 'Contar stock y registrar mermas', included: true },
      { text: 'Pedido sugerido al proveedor', included: false },
      { text: 'Soporte por WhatsApp', included: false }
    ]
  },
  {
    id: 'pro',
    name: 'Bodega Pro',
    tagline: 'La bodega completa, con ayuda cuando la necesites',
    monthly: 39,
    yearly: yearOf(39),
    recommended: true,
    features: [
      { text: 'Todo lo de Bodega Básica', included: true },
      { text: 'Pedido sugerido al proveedor por WhatsApp', included: true },
      { text: 'Lo más vendido del día', included: true },
      { text: 'Soporte en español por WhatsApp', included: true }
    ]
  }
];

export const planById = (id: PlanId): Plan => PLANS.find((p) => p.id === id) ?? PLANS[0];

/** Orden para saber si un cambio es "subir" o "bajar" de plan. */
export const planRank = (id: PlanId): number => PLANS.findIndex((p) => p.id === id);
