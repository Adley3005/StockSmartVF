import {
  collection,
  doc,
  onSnapshot,
  writeBatch,
  Firestore,
  Unsubscribe,
  DocumentData
} from 'firebase/firestore';
import { BodegaData, SCHEMA_VERSION } from './storage';

/**
 * Sincronización con Firestore.
 *
 * Estructura (un documento por registro, cada bodega aislada por el uid de su dueño):
 *   bodegas/{uid}                      → { schema, ticketCounter }
 *   bodegas/{uid}/products/{id}
 *   bodegas/{uid}/customers/{id}
 *   bodegas/{uid}/sales/{id}
 *   bodegas/{uid}/stockAdjustments/{id}
 *
 * La app sigue trabajando con listas en memoria; aquí se compara el antes y el después
 * y solo se escriben los documentos que cambiaron. Firestore guarda las escrituras en el
 * equipo si no hay internet y las envía al volver la señal.
 */

export const COLLECTIONS = ['products', 'customers', 'sales', 'stockAdjustments'] as const;
export type CollectionName = (typeof COLLECTIONS)[number];

type WithId = { id: string };

export interface CollectionDiff<T extends WithId> {
  upserts: T[];
  deletes: string[];
}

/**
 * JSON con las claves ordenadas: Firestore no garantiza el orden de los campos al leer,
 * y sin esto un documento igual parecería distinto.
 */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
    .join(',')}}`;
}

/** Qué documentos hay que crear/actualizar y cuáles borrar para pasar de `prev` a `next`. */
export function diffById<T extends WithId>(prev: T[], next: T[]): CollectionDiff<T> {
  const before = new Map(prev.map((x) => [x.id, stableStringify(x)]));
  const after = new Set(next.map((x) => x.id));
  return {
    upserts: next.filter((x) => before.get(x.id) !== stableStringify(x)),
    deletes: prev.filter((x) => !after.has(x.id)).map((x) => x.id)
  };
}

export type SyncedData = Omit<BodegaData, 'schema'>;

/** Cuántas operaciones de escritura implica pasar de `prev` a `next` (0 = nada que hacer). */
export function countChanges(prev: SyncedData, next: SyncedData): number {
  let n = prev.ticketCounter !== next.ticketCounter || stableStringify(prev.profile) !== stableStringify(next.profile) ? 1 : 0;
  for (const name of COLLECTIONS) {
    const d = diffById<WithId>(prev[name] as WithId[], next[name] as WithId[]);
    n += d.upserts.length + d.deletes.length;
  }
  return n;
}

/** Firestore no acepta `undefined`; JSON lo quita y deja un objeto plano. */
const plain = (x: unknown): DocumentData => JSON.parse(JSON.stringify(x));

/** Escribe en Firestore solo lo que cambió. Lotes de hasta 450 operaciones (el límite es 500). */
export async function writeChanges(db: Firestore, uid: string, prev: SyncedData, next: SyncedData): Promise<void> {
  const ops: ((b: ReturnType<typeof writeBatch>) => void)[] = [];
  const root = doc(db, 'bodegas', uid);

  const profileChanged = stableStringify(prev.profile) !== stableStringify(next.profile);
  if (prev.ticketCounter !== next.ticketCounter || profileChanged) {
    const rootData: DocumentData = { schema: SCHEMA_VERSION, ticketCounter: next.ticketCounter };
    if (next.profile) rootData.profile = plain(next.profile);
    ops.push((b) => b.set(root, rootData, { merge: true }));
  }
  for (const name of COLLECTIONS) {
    const { upserts, deletes } = diffById<WithId>(prev[name] as WithId[], next[name] as WithId[]);
    for (const item of upserts) ops.push((b) => b.set(doc(root, name, item.id), plain(item)));
    for (const id of deletes) ops.push((b) => b.delete(doc(root, name, id)));
  }

  for (let i = 0; i < ops.length; i += 450) {
    const batch = writeBatch(db);
    ops.slice(i, i + 450).forEach((op) => op(batch));
    // Sin internet la promesa no se resuelve hasta sincronizar; no se espera para no bloquear la app
    batch.commit().catch((e) => console.error('No se pudo guardar en la nube', e));
  }
}

/** Sube todos los datos de una vez (primer ingreso o restablecer la demo). */
export function uploadAll(db: Firestore, uid: string, data: SyncedData, previous?: SyncedData): Promise<void> {
  const empty: SyncedData = { products: [], customers: [], sales: [], stockAdjustments: [], ticketCounter: -1 };
  return writeChanges(db, uid, previous ?? empty, data);
}

/**
 * Escucha los datos de la bodega. Llama a `onData` cuando ya llegaron las 4 colecciones
 * y el documento principal, y otra vez con cada cambio.
 * `exists` es false si la bodega todavía no tiene datos en la nube (primer ingreso).
 */
export function subscribeBodega(
  db: Firestore,
  uid: string,
  onData: (data: SyncedData, info: { exists: boolean; fromCache: boolean }) => void,
  onError: (e: Error) => void
): Unsubscribe {
  const root = doc(db, 'bodegas', uid);
  const state: Partial<SyncedData> = {};
  let rootExists = false;
  let fromCache = true;
  const ready = new Set<string>();

  const emit = () => {
    if (ready.size < COLLECTIONS.length + 1) return;
    onData(
      {
        products: state.products ?? [],
        customers: state.customers ?? [],
        sales: (state.sales ?? []).sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
        stockAdjustments: (state.stockAdjustments ?? []).sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
        ticketCounter: state.ticketCounter ?? 0,
        profile: state.profile
      },
      { exists: rootExists, fromCache }
    );
  };

  const unsubs: Unsubscribe[] = [
    onSnapshot(
      root,
      // Sin esto, si la caché ya "sabía" que la bodega no existe, Firestore no avisa cuando el
      // servidor lo confirma (el dato no cambia, solo su origen) y el registro nunca empezaría.
      { includeMetadataChanges: true },
      (snap) => {
        rootExists = snap.exists();
        fromCache = snap.metadata.fromCache;
        state.ticketCounter = (snap.data()?.ticketCounter as number | undefined) ?? 0;
        state.profile = snap.data()?.profile as SyncedData['profile'];
        ready.add('root');
        emit();
      },
      onError
    ),
    ...COLLECTIONS.map((name) =>
      onSnapshot(
        collection(root, name),
        (snap) => {
          (state as Record<string, unknown>)[name] = snap.docs.map((d) => d.data());
          ready.add(name);
          emit();
        },
        onError
      )
    )
  ];

  return () => unsubs.forEach((u) => u());
}
