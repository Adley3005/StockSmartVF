/**
 * Identificadores únicos para productos, lotes, ventas, movimientos, etc.
 * Con Date.now() dos registros creados en el mismo milisegundo chocaban;
 * con randomUUID no, y además sirven tal cual como id de documento en la base de datos.
 */
export function newId(prefix: string): string {
  const uuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${uuid}`;
}
