/**
 * Dinero en soles. Se redondea a céntimos en cada operación que se guarda,
 * para que 0.1 + 0.2 no deje saldos como 0.30000000000000004.
 */
export const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;
