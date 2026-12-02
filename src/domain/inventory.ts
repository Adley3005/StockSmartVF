import { Lot, Product } from '../types';
import { getProductEarliestExpiry } from '../utils/helpers';

/**
 * Reglas de inventario (funciones puras, sin React ni almacenamiento).
 * - El stock es la suma de los lotes.
 * - FEFO: se descuenta primero del lote que vence antes.
 * - `expiryDate` del producto = vencimiento más próximo de sus lotes con unidades.
 */

const byExpiry = (a: Lot, b: Lot) => a.expiryDate.localeCompare(b.expiryDate);

/** Unidades válidas para mover stock: entero finito mayor que 0. Lo demás es 0 (no se mueve nada). */
const validUnits = (units: number): number => (Number.isFinite(units) && units > 0 ? Math.floor(units) : 0);

/** Recalcula stock y vencimiento a partir de los lotes (borra lotes en 0). */
export function withLots(prod: Product, lots: Lot[]): Product {
  const clean = lots.filter((l) => l.quantity > 0);
  const stock = clean.reduce((n, l) => n + l.quantity, 0);
  return { ...prod, lots: clean, stock, expiryDate: getProductEarliestExpiry({ ...prod, stock, lots: clean }) };
}

/** Qué unidades saldrían de cada lote si se descuentan `units` con FEFO. */
export function takeFromLotsFefo(prod: Product, units: number): Lot[] {
  const taken: Lot[] = [];
  let remaining = validUnits(units);
  for (const lot of [...(prod.lots || [])].sort(byExpiry)) {
    if (remaining <= 0) break;
    const take = Math.min(lot.quantity, remaining);
    if (take > 0) {
      taken.push({ ...lot, quantity: take });
      remaining -= take;
    }
  }
  return taken;
}

/**
 * Descuenta `units` con FEFO. Nunca deja stock negativo.
 * Productos sin lotes (datos antiguos) solo bajan su `stock`.
 */
export function deductStockFefo(prod: Product, units: number): Product {
  const n = validUnits(units);
  if (n === 0) return prod;
  if (!prod.lots || prod.lots.length === 0) {
    return { ...prod, stock: Math.max(0, prod.stock - n) };
  }
  let remaining = n;
  const lots = [...prod.lots].sort(byExpiry).map((lot) => {
    if (remaining <= 0) return lot;
    const take = Math.min(lot.quantity, remaining);
    remaining -= take;
    return { ...lot, quantity: lot.quantity - take };
  });
  return withLots(prod, lots);
}

/**
 * Devuelve unidades al mismo lote del que salieron (deshacer venta).
 * Si el lote ya no existe, se vuelve a crear con su fecha.
 * Sin detalle de lotes (ventas antiguas), van al lote que vence antes.
 */
export function restoreStockToLots(prod: Product, units: number, takenLots: Lot[] | undefined, today: string): Product {
  const lots = [...(prod.lots || [])];

  if (takenLots && takenLots.length > 0) {
    for (const taken of takenLots) {
      if (validUnits(taken.quantity) === 0) continue;
      const idx = lots.findIndex((l) => l.id === taken.id);
      if (idx >= 0) lots[idx] = { ...lots[idx], quantity: lots[idx].quantity + taken.quantity };
      else lots.push({ ...taken });
    }
    return withLots(prod, lots);
  }

  units = validUnits(units);
  if (units === 0) return prod;
  if (lots.length > 0) {
    lots.sort(byExpiry);
    lots[0] = { ...lots[0], quantity: lots[0].quantity + units };
    return withLots(prod, lots);
  }

  return withLots(prod, [{ id: `${prod.id}-restored`, quantity: units, expiryDate: prod.expiryDate, receivedAt: today }]);
}

/** Recibir mercadería: siempre crea un lote nuevo; nunca toca la fecha de los existentes. */
export function addLot(prod: Product, lot: Lot): Product {
  if (validUnits(lot.quantity) === 0) return prod;
  return withLots(prod, [...(prod.lots || []), lot]);
}

/**
 * Ajustar al conteo físico.
 * - Si hay menos de lo registrado, se descuenta con FEFO (lo más viejo es lo que suele faltar).
 * - Si hay más, la diferencia se suma al lote más nuevo (el de vencimiento más lejano);
 *   si no hay lotes, se crea uno con `newLotExpiry` (o el vencimiento conocido del producto).
 */
export function adjustToCount(prod: Product, physicalCount: number, newLotId: string, today: string, newLotExpiry?: string): Product {
  if (!Number.isFinite(physicalCount)) return prod;
  const count = Math.max(0, Math.floor(physicalCount));
  const diff = count - prod.stock;
  if (diff === 0) return prod;
  if (diff < 0) return deductStockFefo(prod, -diff);

  const lots = [...(prod.lots || [])].sort(byExpiry);
  if (lots.length > 0) {
    const last = lots.length - 1;
    lots[last] = { ...lots[last], quantity: lots[last].quantity + diff };
    return withLots(prod, lots);
  }
  return withLots(prod, [{ id: newLotId, quantity: diff, expiryDate: newLotExpiry || prod.expiryDate, receivedAt: today }]);
}
