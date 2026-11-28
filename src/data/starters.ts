import { Product } from '../types';
import { INITIAL_PRODUCTS, INITIAL_CUSTOMERS, createSeedSales, SEED_TICKET_COUNTER } from './mockData';
import type { SyncedData } from './cloudSync';

/** Cómo quiere empezar una bodega nueva. */
export type StartChoice = 'tipicos' | 'vacio' | 'demo';

/**
 * Catálogo de productos típicos de bodega, SIN stock ni lotes:
 * la persona solo tiene que "Recibir mercadería" de lo que tenga. No trae ventas ni vecinos.
 */
export function typicalCatalog(): Product[] {
  return INITIAL_PRODUCTS.map((p) => ({ ...p, stock: 0, lots: [], expiryDate: '' }));
}

/** Datos iniciales de una bodega nueva según lo que eligió en el registro. */
export function starterData(choice: StartChoice): Omit<SyncedData, 'profile'> {
  if (choice === 'demo') {
    return {
      products: INITIAL_PRODUCTS,
      customers: INITIAL_CUSTOMERS,
      sales: createSeedSales(),
      stockAdjustments: [],
      ticketCounter: SEED_TICKET_COUNTER
    };
  }
  return {
    products: choice === 'tipicos' ? typicalCatalog() : [],
    customers: [],
    sales: [],
    stockAdjustments: [],
    ticketCounter: 0
  };
}
