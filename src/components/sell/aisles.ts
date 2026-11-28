import { ProductCategory } from '../../types';

export type AisleId = 'top' | ProductCategory;

export interface Aisle {
  id: AisleId;
  label: string;
  emoji: string;
  /** Color de fondo suave de la góndola (siempre con texto espresso encima). */
  tint: string;
  /** Color de acento: borde de la pestaña activa y barra de la tarjeta. */
  accent: string;
}

/**
 * Góndolas del mostrador. "Lo más vendido" va primero para vender sin buscar.
 * Colores suaves y cálidos que conviven con la paleta de marca; el texto siempre es espresso.
 */
export const AISLES: Aisle[] = [
  { id: 'top', label: 'Lo más vendido', emoji: '⭐', tint: '#FBEFD2', accent: '#D9A441' },
  { id: 'Abarrotes', label: 'Abarrotes', emoji: '🍚', tint: '#F4E6CC', accent: '#B07A4F' },
  { id: 'Lácteos', label: 'Lácteos', emoji: '🥛', tint: '#E4ECF4', accent: '#6D8FB3' },
  { id: 'Bebidas', label: 'Bebidas', emoji: '🥤', tint: '#F8DCD3', accent: '#C8644B' },
  { id: 'Snacks', label: 'Snacks y galletas', emoji: '🍪', tint: '#F3E0EA', accent: '#B36A8E' },
  { id: 'Limpieza', label: 'Limpieza', emoji: '🧼', tint: '#DCEFE5', accent: '#4C8A4F' }
];

export const aisleById = (id: AisleId): Aisle => AISLES.find((a) => a.id === id) ?? AISLES[0];
