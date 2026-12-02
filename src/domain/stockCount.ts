import { Product, ProductCategory, SaleTransaction } from '../types';
import { getDaysDifference, getStockStatus, toLimaDateISO } from '../utils/helpers';
import { Check, checkLotExpiry, parseUnits } from './validation';
import { topSellers } from './sales';

/**
 * Conteo de stock (funciones puras).
 * Motivo: en la entrevista a una encargada de almacén, el mayor dolor fue que
 * "en el sistema hay cinco y en físico dos o ninguna", y que solo cuentan una vez al mes.
 * Un conteo corto y frecuente de lo que importa es más realista que contar todo.
 */

/** Cada cuántos días se recuerda contar. */
export const COUNT_REMINDER_DAYS = 30;

const CATEGORY_ORDER: ProductCategory[] = ['Abarrotes', 'Lácteos', 'Bebidas', 'Snacks', 'Limpieza'];

/**
 * Productos del conteo rápido: agotados, por reponer y los más vendidos de los
 * últimos 7 días (hasta `topLimit`). Sin repetidos, ordenados por pasillo y nombre.
 */
export function quickCountProducts(
  products: Product[],
  sales: SaleTransaction[],
  today: string,
  topLimit = 10
): Product[] {
  const recent = sales.filter((s) => {
    if (s.status !== 'COMPLETED') return false;
    const days = getDaysDifference(toLimaDateISO(s.timestamp), today);
    return days <= 0 && days > -7;
  });
  const topIds = new Set(topSellers(recent, topLimit).map((t) => t.productId));

  return products
    .filter((p) => getStockStatus(p) !== 'OK' || topIds.has(p.id))
    .sort(
      (a, b) =>
        CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || a.name.localeCompare(b.name, 'es')
    );
}

/** Días desde el último conteo (null si nunca se contó o la fecha no sirve). */
export function daysSinceCount(lastCountDay: string | null | undefined, today: string): number | null {
  if (!lastCountDay || !/^\d{4}-\d{2}-\d{2}$/.test(lastCountDay)) return null;
  return Math.max(0, -getDaysDifference(lastCountDay, today));
}

/** ¿Toca recordar el conteo? Nunca se contó, o pasaron COUNT_REMINDER_DAYS días o más. */
export function shouldRemindCount(lastCountDay: string | null | undefined, today: string): boolean {
  const days = daysSinceCount(lastCountDay, today);
  return days === null || days >= COUNT_REMINDER_DAYS;
}

/** ¿Hace falta pedir vencimiento? Solo si suben unidades y el producto no tiene lotes donde sumarlas. */
export const needsExpiryForCount = (product: Product, physicalCount: number): boolean =>
  physicalCount > product.stock && (product.lots ?? []).length === 0;

/**
 * Corrección rápida desde el mostrador ("Sí tengo, corregir").
 * Valida el conteo y, si hace falta crear un lote, su fecha de vencimiento.
 */
export function checkQuickFix(
  product: Product,
  physicalCount: unknown,
  expiryDate: string,
  today: string
): Check<{ count: number; expiryDate?: string }> {
  const c = parseUnits(physicalCount, 0, 'Lo que hay en el estante');
  if (!c.ok) return { ok: false, error: c.error };
  if (needsExpiryForCount(product, c.value)) {
    const e = checkLotExpiry(expiryDate, today);
    if (!e.ok) return { ok: false, error: e.error };
    return { ok: true, value: { count: c.value, expiryDate: e.value } };
  }
  return { ok: true, value: { count: c.value } };
}
