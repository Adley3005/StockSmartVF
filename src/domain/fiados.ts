import { CustomerFiado, PaymentMethod } from '../types';
import { round2 } from './money';

/**
 * Registrar un abono. Si el vecino entrega más de lo que debe, el saldo queda en 0
 * y se devuelve el vuelto (no se pierde). Función pura.
 */
export function applyAbono(
  customer: CustomerFiado,
  amount: number,
  method: PaymentMethod,
  movementId: string,
  today: string
): { customer: CustomerFiado; changeDue: number; applied: number } {
  const paid = round2(Math.max(0, amount));
  const applied = round2(Math.min(paid, customer.balance));
  const changeDue = round2(paid - applied);

  const description =
    changeDue > 0
      ? `Abono (${method}) · canceló todo · vuelto S/ ${changeDue.toFixed(2)}`
      : `Abono (${method})`;

  return {
    applied,
    changeDue,
    customer: {
      ...customer,
      balance: round2(customer.balance - applied),
      movements: [{ id: movementId, date: today, description, amount: -applied, method }, ...customer.movements]
    }
  };
}

/** Anotar una compra fiada en la libreta del vecino. */
export function addFiadoPurchase(
  customer: CustomerFiado,
  total: number,
  description: string,
  ticketNumber: string,
  movementId: string,
  today: string
): CustomerFiado {
  return {
    ...customer,
    balance: round2(customer.balance + total),
    movements: [{ id: movementId, date: today, description, amount: round2(total), ticketNumber }, ...customer.movements]
  };
}

/** Deshacer una compra fiada: se resta y se quita su movimiento por número de ticket. */
export function removeFiadoPurchase(customer: CustomerFiado, total: number, ticketNumber: string): CustomerFiado {
  return {
    ...customer,
    balance: round2(Math.max(0, customer.balance - total)),
    movements: customer.movements.filter((m) => m.ticketNumber !== ticketNumber)
  };
}
