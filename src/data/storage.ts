import { upgradeLegacyBarcodes } from '../domain/barcode';
import { BodegaProfile, CustomerFiado, Product, SaleItem, SaleTransaction, StockAdjustmentRecord } from '../types';

/**
 * Capa de almacenamiento. Es el ÚNICO lugar que sabe dónde y cómo se guardan los datos.
 * Hoy usa localStorage; al conectar la base de datos (Firestore) se reemplaza aquí,
 * sin tocar las pantallas ni las reglas de negocio.
 */

export const SCHEMA_VERSION = 3;
const STORAGE_KEY = 'stocksmart_data';
const LEGACY_KEY_V2 = 'stocksmart_app_data_v2';

/** Datos de negocio de una bodega. */
export interface BodegaData {
  schema: number;
  products: Product[];
  customers: CustomerFiado[];
  sales: SaleTransaction[];
  stockAdjustments: StockAdjustmentRecord[];
  /** Último número de ticket usado. El próximo es ticketCounter + 1. */
  ticketCounter: number;
  /** Datos del registro (nombre, bodega, pagos). Ausente en bodegas creadas antes del registro. */
  profile?: BodegaProfile;
}

/** Preferencias del dispositivo (no son datos de negocio). */
export interface DeviceSettings {
  shift: string;
  cashier: string;
  /** Último día (YYYY-MM-DD, Lima) en que se contó el stock en este equipo. */
  lastStockCountDay?: string;
}

type LegacySaleItem = { product?: Product; quantity: number } & Partial<SaleItem>;

/** Convierte una línea de venta antigua (con el producto completo) a la forma liviana. */
function migrateSaleItem(item: LegacySaleItem): SaleItem {
  if (item.productId) return item as SaleItem;
  const p = item.product as Product;
  return { productId: p.id, name: p.name, unit: p.unit, price: p.price, quantity: item.quantity };
}

/** Lleva datos de cualquier versión anterior a la actual. */
export function migrate(raw: Record<string, unknown>): BodegaData | null {
  if (!raw || !Array.isArray(raw.products) || !Array.isArray(raw.customers)) return null;
  const sales = Array.isArray(raw.sales) ? (raw.sales as Record<string, unknown>[]) : [];
  return {
    schema: SCHEMA_VERSION,
    // Códigos viejos de la demo (12 dígitos) → EAN-13, iguales a los de la bodega 3D
    products: upgradeLegacyBarcodes(raw.products as Product[]),
    customers: raw.customers as CustomerFiado[],
    sales: sales.map((s) => {
      const { synced: _synced, ...rest } = s as Record<string, unknown>;
      return {
        ...(rest as unknown as SaleTransaction),
        items: ((s.items as LegacySaleItem[]) || []).map(migrateSaleItem)
      };
    }),
    stockAdjustments: Array.isArray(raw.stockAdjustments) ? (raw.stockAdjustments as StockAdjustmentRecord[]) : [],
    ticketCounter: typeof raw.ticketCounter === 'number' ? raw.ticketCounter : 0,
    profile: (raw.profile as BodegaProfile | undefined) ?? undefined
  };
}

export function loadBodegaData(): BodegaData | null {
  try {
    const current = localStorage.getItem(STORAGE_KEY);
    if (current) return migrate(JSON.parse(current));
    // Datos guardados por la versión anterior de la app
    const legacy = localStorage.getItem(LEGACY_KEY_V2);
    if (legacy) return migrate(JSON.parse(legacy));
  } catch (e) {
    console.warn('No se pudieron leer los datos guardados', e);
  }
  return null;
}

export function saveBodegaData(data: Omit<BodegaData, 'schema'>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ schema: SCHEMA_VERSION, ...data }));
    localStorage.removeItem(LEGACY_KEY_V2);
  } catch (e) {
    console.error('No se pudieron guardar los datos', e);
  }
}

export function clearBodegaData(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_KEY_V2);
  } catch {
    // sin almacenamiento disponible: no hay nada que borrar
  }
}

const SETTINGS_KEY = 'stocksmart_device';

export function loadDeviceSettings(): DeviceSettings | null {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return JSON.parse(raw);
    const legacy = localStorage.getItem(LEGACY_KEY_V2);
    if (legacy) {
      const l = JSON.parse(legacy);
      if (l.shift || l.cashier) return { shift: l.shift ?? 'Mañana', cashier: l.cashier ?? 'Don Pepe' };
    }
  } catch {
    // se usan los valores por defecto
  }
  return null;
}

export function saveDeviceSettings(s: DeviceSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // no es crítico
  }
}
