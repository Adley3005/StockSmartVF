import { describe, it, expect } from 'vitest';
import { PLANS, planById, planPrice, planRank } from './plans';
import { DEMO_PROFILE } from './profile';

describe('planes de suscripción', () => {
  it('hay tres planes en orden: gratis, básico, pro', () => {
    expect(PLANS.map((p) => p.id)).toEqual(['gratis', 'basico', 'pro']);
    expect(planRank('pro')).toBeGreaterThan(planRank('basico'));
    expect(planRank('basico')).toBeGreaterThan(planRank('gratis'));
  });

  it('el anual regala 2 meses y el gratuito no cuesta nada', () => {
    for (const p of PLANS) {
      expect(p.yearly).toBe(p.monthly * 10);
      if (p.promo) expect(p.promo.yearly).toBe(p.promo.monthly * 10);
    }
    expect(planById('gratis').monthly).toBe(0);
  });

  it('solo un plan es el recomendado', () => {
    expect(PLANS.filter((p) => p.recommended)).toHaveLength(1);
  });

  it('las cuentas anteriores a los planes (perfil demo) quedan en Pro', () => {
    expect(DEMO_PROFILE.plan).toBe('pro');
  });

  it('Pro cuesta S/ 59 y por lanzamiento se cobra S/ 39 con el regular tachado', () => {
    const pro = planById('pro');
    expect(planPrice(pro, 'mensual')).toEqual({ amount: 39, regular: 59, percentOff: 34 });
    expect(planPrice(pro, 'anual')).toEqual({ amount: 390, regular: 590, percentOff: 34 });
  });

  it('sin promoción solo hay un precio, sin tachado', () => {
    expect(planPrice(planById('basico'), 'mensual')).toEqual({ amount: 19 });
    expect(planPrice(planById('gratis'), 'anual')).toEqual({ amount: 0 });
    // Una "promo" que no baja el precio no se muestra como descuento
    const raro = { ...planById('basico'), promo: { monthly: 19, yearly: 190 } };
    expect(planPrice(raro, 'mensual')).toEqual({ amount: 19 });
  });
});
