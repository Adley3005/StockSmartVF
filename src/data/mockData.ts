import { Product, CustomerFiado, SaleTransaction, SaleItem } from '../types';
import { getTodayISO, addDays, limaTimeToISO } from '../utils/helpers';

// Las fechas de la demo son relativas a hoy: d(-3) = hace 3 días, d(5) = dentro de 5 días.
// Así la demo siempre muestra la misma mezcla de vencidos, por vencer y vigentes.
const TODAY = getTodayISO();
const d = (n: number): string => addDays(TODAY, n);

export const INITIAL_PRODUCTS: Product[] = [
  // --- ABARROTES (14) ---
  {
    id: 'prod-01',
    name: 'Arroz Costeño Extra 1kg',
    category: 'Abarrotes',
    price: 4.80,
    cost: 3.90,
    stock: 0, // Agotado
    minStock: 12,
    unit: 'bolsa',
    expiryDate: d(130),
    barcode: '7750123000014',
    isTopSeller: true,
    lots: []
  },
  {
    id: 'prod-02',
    name: 'Azúcar Rubia Paramonga 1kg',
    category: 'Abarrotes',
    price: 4.20,
    cost: 3.40,
    stock: 4, // Bajo (min 10)
    minStock: 10,
    unit: 'bolsa',
    expiryDate: d(265),
    barcode: '7750123000021',
    isTopSeller: true,
    lots: [
      { id: 'prod-02-l1', quantity: 4, expiryDate: d(265), receivedAt: d(-23) }
    ]
  },
  {
    id: 'prod-03',
    name: 'Aceite Primor Clásico 1L',
    category: 'Abarrotes',
    price: 9.50,
    cost: 7.80,
    stock: 0, // Agotado
    minStock: 8,
    unit: 'botella',
    expiryDate: d(184),
    barcode: '7750123000038',
    isTopSeller: true,
    lots: []
  },
  {
    id: 'prod-04',
    name: 'Fideos Don Vittorio Lavaggi 500g',
    category: 'Abarrotes',
    price: 3.40,
    cost: 2.70,
    stock: 2, // Bajo (min 10)
    minStock: 10,
    unit: 'bolsa',
    expiryDate: d(158),
    barcode: '7750123000045',
    isTopSeller: true,
    lots: [
      { id: 'prod-04-l1', quantity: 2, expiryDate: d(158), receivedAt: d(-28) }
    ]
  },
  {
    id: 'prod-05',
    name: 'Fideos Molitalia Canuto 500g',
    category: 'Abarrotes',
    price: 3.60,
    cost: 2.90,
    stock: 14,
    minStock: 8,
    unit: 'bolsa',
    expiryDate: d(214),
    barcode: '7750123000052',
    lots: [
      { id: 'prod-05-l1', quantity: 14, expiryDate: d(214), receivedAt: d(-26) }
    ]
  },
  {
    id: 'prod-06',
    name: 'Atún Primor Lomitos en Aceite 170g',
    category: 'Abarrotes',
    price: 5.80,
    cost: 4.60,
    stock: 20,
    minStock: 10,
    unit: 'lata',
    expiryDate: d(408),
    barcode: '7750123000069',
    lots: [
      { id: 'prod-06-l1', quantity: 20, expiryDate: d(408), receivedAt: d(-37) }
    ]
  },
  {
    id: 'prod-07',
    name: 'Gratinado Real Filete de Atún 170g',
    category: 'Abarrotes',
    price: 4.90,
    cost: 3.80,
    stock: 16,
    minStock: 8,
    unit: 'lata',
    expiryDate: d(339),
    barcode: '7750123000076',
    lots: [
      { id: 'prod-07-l1', quantity: 16, expiryDate: d(339), receivedAt: d(-49) }
    ]
  },
  {
    id: 'prod-08',
    name: 'Sal de Mesa Marina Emsal 1kg',
    category: 'Abarrotes',
    price: 1.80,
    cost: 1.20,
    stock: 25,
    minStock: 10,
    unit: 'bolsa',
    expiryDate: d(450),
    barcode: '7750123000083',
    lots: [
      { id: 'prod-08-l1', quantity: 25, expiryDate: d(450), receivedAt: d(-90) }
    ]
  },
  {
    id: 'prod-09',
    name: 'Avena 3 Ositos Clásica 300g',
    category: 'Abarrotes',
    price: 2.90,
    cost: 2.20,
    stock: 15,
    minStock: 8,
    unit: 'bolsa',
    expiryDate: d(144),
    barcode: '7750123000090',
    lots: [
      { id: 'prod-09-l1', quantity: 15, expiryDate: d(144), receivedAt: d(-54) }
    ]
  },
  {
    id: 'prod-10',
    name: 'Avena Quaker Tradicional 330g',
    category: 'Abarrotes',
    price: 3.50,
    cost: 2.70,
    stock: 12,
    minStock: 6,
    unit: 'bolsa',
    expiryDate: d(192),
    barcode: '7750123000106',
    lots: [
      { id: 'prod-10-l1', quantity: 12, expiryDate: d(192), receivedAt: d(-49) }
    ]
  },
  {
    id: 'prod-11',
    name: 'Lenteja Criolla Costeño 500g',
    category: 'Abarrotes',
    price: 4.50,
    cost: 3.50,
    stock: 10,
    minStock: 6,
    unit: 'bolsa',
    expiryDate: d(287),
    barcode: '7750123000113',
    lots: [
      { id: 'prod-11-l1', quantity: 10, expiryDate: d(287), receivedAt: d(-68) }
    ]
  },
  {
    id: 'prod-12',
    name: 'Salsa de Tomate Pomarola 150g',
    category: 'Abarrotes',
    price: 2.20,
    cost: 1.60,
    stock: 18,
    minStock: 10,
    unit: 'bolsa',
    expiryDate: d(143),
    barcode: '7750123000120',
    lots: [
      { id: 'prod-12-l1', quantity: 18, expiryDate: d(143), receivedAt: d(-59) }
    ]
  },
  {
    id: 'prod-13',
    name: 'Sillao Kikko 150ml',
    category: 'Abarrotes',
    price: 2.50,
    cost: 1.80,
    stock: 14,
    minStock: 6,
    unit: 'botella',
    expiryDate: d(372),
    barcode: '7750123000137',
    lots: [
      { id: 'prod-13-l1', quantity: 14, expiryDate: d(372), receivedAt: d(-37) }
    ]
  },
  {
    id: 'prod-14',
    name: 'Huevos Rosados de Granja 1kg',
    category: 'Abarrotes',
    price: 8.50,
    cost: 7.20,
    stock: 18,
    minStock: 8,
    unit: 'kg',
    expiryDate: d(20),
    barcode: '7750123000144',
    isTopSeller: true,
    lots: [
      { id: 'prod-14-l1', quantity: 18, expiryDate: d(20), receivedAt: d(-6) }
    ]
  },

  // --- LÁCTEOS (8) ---
  {
    id: 'prod-15',
    name: 'Leche Gloria Azul Entera 400g',
    category: 'Lácteos',
    price: 4.30,
    cost: 3.60,
    stock: 3, // Bajo (min 16)
    minStock: 16,
    unit: 'lata',
    expiryDate: d(224),
    barcode: '7750123000151',
    isTopSeller: true,
    lots: [
      { id: 'prod-15-l1', quantity: 3, expiryDate: d(224), receivedAt: d(-37) }
    ]
  },
  {
    id: 'prod-16',
    name: 'Leche Gloria Evaporada Roja 400g',
    category: 'Lácteos',
    price: 4.30,
    cost: 3.60,
    stock: 12,
    minStock: 8,
    unit: 'lata',
    expiryDate: d(250),
    barcode: '7750123000168',
    lots: [
      { id: 'prod-16-l1', quantity: 12, expiryDate: d(250), receivedAt: d(-33) }
    ]
  },
  {
    id: 'prod-17',
    name: 'Yogur Gloria Fresa 1L',
    category: 'Lácteos',
    price: 6.50,
    cost: 5.10,
    stock: 4, // OK de stock pero Vencido hace 18 días
    minStock: 3,
    unit: 'botella',
    expiryDate: d(-18), // Vencido
    barcode: '7750123000175',
    lots: [
      { id: 'prod-17-l1', quantity: 4, expiryDate: d(-18), receivedAt: d(-49) }
    ]
  },
  {
    id: 'prod-18',
    name: 'Leche Chocolatada Gloria 1L',
    category: 'Lácteos',
    price: 5.90,
    cost: 4.70,
    stock: 6, // OK de stock, Por vencer en 3 días
    minStock: 4,
    unit: 'botella',
    expiryDate: d(3),
    barcode: '7750123000182',
    lots: [
      { id: 'prod-18-l1', quantity: 6, expiryDate: d(3), receivedAt: d(-28) }
    ]
  },
  {
    id: 'prod-19',
    name: 'Margarina Dorina 225g',
    category: 'Lácteos',
    price: 3.20,
    cost: 2.50,
    stock: 1, // Bajo Y por vencer
    minStock: 4,
    unit: 'bolsa',
    expiryDate: d(5),
    barcode: '7750123000199',
    lots: [
      { id: 'prod-19-l1', quantity: 1, expiryDate: d(5), receivedAt: d(-49) }
    ]
  },
  {
    id: 'prod-20',
    name: 'Mantequilla Gloria con Sal 200g',
    category: 'Lácteos',
    price: 6.80,
    cost: 5.40,
    stock: 9,
    minStock: 4,
    unit: 'bolsa',
    expiryDate: d(53),
    barcode: '7750123000205',
    lots: [
      { id: 'prod-20-l1', quantity: 9, expiryDate: d(53), receivedAt: d(-26) }
    ]
  },
  {
    id: 'prod-21',
    name: 'Queso Fresco Pasteurizado 500g',
    category: 'Lácteos',
    price: 11.50,
    cost: 9.00,
    stock: 3, // OK stock, Por vencer en 2 días
    minStock: 2,
    unit: 'bolsa',
    expiryDate: d(2),
    barcode: '7750123000212',
    lots: [
      { id: 'prod-21-l1', quantity: 3, expiryDate: d(2), receivedAt: d(-7) }
    ]
  },
  {
    id: 'prod-22',
    name: 'Jamónada Especial San Fernando 250g',
    category: 'Lácteos',
    price: 4.80,
    cost: 3.80,
    stock: 5, // OK stock, Por vencer en 6 días
    minStock: 3,
    unit: 'paquete',
    expiryDate: d(6),
    barcode: '7750123000229',
    lots: [
      { id: 'prod-22-l1', quantity: 5, expiryDate: d(6), receivedAt: d(-13) }
    ]
  },

  // --- BEBIDAS (10) ---
  {
    id: 'prod-23',
    name: 'Gaseosa Inka Kola 500ml',
    category: 'Bebidas',
    price: 3.00,
    cost: 2.20,
    stock: 5, // Bajo (min 18)
    minStock: 18,
    unit: 'botella',
    expiryDate: d(73),
    barcode: '7750123000236',
    isTopSeller: true,
    lots: [
      { id: 'prod-23-l1', quantity: 5, expiryDate: d(73), receivedAt: d(-28) }
    ]
  },
  {
    id: 'prod-24',
    name: 'Gaseosa Coca Cola 500ml',
    category: 'Bebidas',
    price: 3.00,
    cost: 2.20,
    stock: 14,
    minStock: 12,
    unit: 'botella',
    expiryDate: d(77),
    barcode: '7750123000243',
    lots: [
      { id: 'prod-24-l1', quantity: 14, expiryDate: d(77), receivedAt: d(-23) }
    ]
  },
  {
    id: 'prod-25',
    name: 'Gaseosa Inka Kola 1.5L',
    category: 'Bebidas',
    price: 6.80,
    cost: 5.30,
    stock: 8,
    minStock: 6,
    unit: 'botella',
    expiryDate: d(99),
    barcode: '7750123000250',
    lots: [
      { id: 'prod-25-l1', quantity: 8, expiryDate: d(99), receivedAt: d(-20) }
    ]
  },
  {
    id: 'prod-26',
    name: 'Gaseosa Coca Cola 1.5L',
    category: 'Bebidas',
    price: 6.80,
    cost: 5.30,
    stock: 7,
    minStock: 6,
    unit: 'botella',
    expiryDate: d(104),
    barcode: '7750123000267',
    lots: [
      { id: 'prod-26-l1', quantity: 7, expiryDate: d(104), receivedAt: d(-20) }
    ]
  },
  {
    id: 'prod-27',
    name: 'Agua San Luis Sin Gas 625ml',
    category: 'Bebidas',
    price: 2.00,
    cost: 1.30,
    stock: 24,
    minStock: 12,
    unit: 'botella',
    expiryDate: d(245),
    barcode: '7750123000274',
    lots: [
      { id: 'prod-27-l1', quantity: 24, expiryDate: d(245), receivedAt: d(-18) }
    ]
  },
  {
    id: 'prod-28',
    name: 'Agua San Luis Con Gas 625ml',
    category: 'Bebidas',
    price: 2.00,
    cost: 1.30,
    stock: 15,
    minStock: 8,
    unit: 'botella',
    expiryDate: d(247),
    barcode: '7750123000281',
    lots: [
      { id: 'prod-28-l1', quantity: 15, expiryDate: d(247), receivedAt: d(-18) }
    ]
  },
  {
    id: 'prod-29',
    name: 'Agua Cielo 625ml',
    category: 'Bebidas',
    price: 1.50,
    cost: 0.90,
    stock: 20,
    minStock: 10,
    unit: 'botella',
    expiryDate: d(222),
    barcode: '7750123000298',
    lots: [
      { id: 'prod-29-l1', quantity: 20, expiryDate: d(222), receivedAt: d(-23) }
    ]
  },
  {
    id: 'prod-30',
    name: 'Cerveza Cristal Lata 355ml',
    category: 'Bebidas',
    price: 4.50,
    cost: 3.50,
    stock: 18,
    minStock: 12,
    unit: 'lata',
    expiryDate: d(173),
    barcode: '7750123000304',
    lots: [
      { id: 'prod-30-l1', quantity: 18, expiryDate: d(173), receivedAt: d(-37) }
    ]
  },
  {
    id: 'prod-31',
    name: 'Cerveza Pilsen Callao Lata 355ml',
    category: 'Bebidas',
    price: 4.80,
    cost: 3.70,
    stock: 16,
    minStock: 12,
    unit: 'lata',
    expiryDate: d(179),
    barcode: '7750123000311',
    lots: [
      { id: 'prod-31-l1', quantity: 16, expiryDate: d(179), receivedAt: d(-37) }
    ]
  },
  {
    id: 'prod-32',
    name: 'Rehidratante Sporade Mandarina 500ml',
    category: 'Bebidas',
    price: 2.50,
    cost: 1.80,
    stock: 12,
    minStock: 6,
    unit: 'botella',
    expiryDate: d(129),
    barcode: '7750123000328',
    lots: [
      { id: 'prod-32-l1', quantity: 12, expiryDate: d(129), receivedAt: d(-28) }
    ]
  },

  // --- SNACKS Y GOLOSINAS (10) ---
  {
    id: 'prod-33',
    name: 'Pan de Molde Bimbo Blanco 480g',
    category: 'Snacks',
    price: 6.90,
    cost: 5.50,
    stock: 2, // OK stock, Vencido hace 4 días
    minStock: 2,
    unit: 'bolsa',
    expiryDate: d(-4), // Vencido
    barcode: '7750123000335',
    lots: [
      { id: 'prod-33-l1', quantity: 2, expiryDate: d(-4), receivedAt: d(-13) }
    ]
  },
  {
    id: 'prod-34',
    name: 'Pan Francés Bolsa x 10 unids',
    category: 'Snacks',
    price: 3.00,
    cost: 2.20,
    stock: 15,
    minStock: 6,
    unit: 'bolsa',
    expiryDate: d(1),
    barcode: '7750123000342',
    isTopSeller: true,
    lots: [
      { id: 'prod-34-l1', quantity: 15, expiryDate: d(1), receivedAt: d(0) }
    ]
  },
  {
    id: 'prod-35',
    name: 'Galletas Casino Menta 6 unids',
    category: 'Snacks',
    price: 1.20,
    cost: 0.85,
    stock: 22,
    minStock: 10,
    unit: 'paquete',
    expiryDate: d(186),
    barcode: '7750123000359',
    lots: [
      { id: 'prod-35-l1', quantity: 22, expiryDate: d(186), receivedAt: d(-37) }
    ]
  },
  {
    id: 'prod-36',
    name: 'Galletas Margarita Field 4 unids',
    category: 'Snacks',
    price: 1.00,
    cost: 0.70,
    stock: 30,
    minStock: 12,
    unit: 'paquete',
    expiryDate: d(205),
    barcode: '7750123000366',
    lots: [
      { id: 'prod-36-l1', quantity: 30, expiryDate: d(205), receivedAt: d(-33) }
    ]
  },
  {
    id: 'prod-37',
    name: 'Galletas Soda San Jorge 6 unids',
    category: 'Snacks',
    price: 1.00,
    cost: 0.70,
    stock: 25,
    minStock: 12,
    unit: 'paquete',
    expiryDate: d(250),
    barcode: '7750123000373',
    lots: [
      { id: 'prod-37-l1', quantity: 25, expiryDate: d(250), receivedAt: d(-28) }
    ]
  },
  {
    id: 'prod-38',
    name: 'Galletas Oreo Regular 108g',
    category: 'Snacks',
    price: 2.50,
    cost: 1.80,
    stock: 0, // Agotado
    minStock: 15,
    unit: 'paquete',
    expiryDate: d(54),
    barcode: '7750123000380',
    lots: []
  },
  {
    id: 'prod-39',
    name: 'Chizitos Karinto Picante 45g',
    category: 'Snacks',
    price: 1.50,
    cost: 1.00,
    stock: 18,
    minStock: 10,
    unit: 'bolsa',
    expiryDate: d(104),
    barcode: '7750123000397',
    lots: [
      { id: 'prod-39-l1', quantity: 18, expiryDate: d(104), receivedAt: d(-23) }
    ]
  },
  {
    id: 'prod-40',
    name: 'Cuates Picantes 45g',
    category: 'Snacks',
    price: 1.20,
    cost: 0.80,
    stock: 16,
    minStock: 8,
    unit: 'bolsa',
    expiryDate: d(133),
    barcode: '7750123000403',
    lots: [
      { id: 'prod-40-l1', quantity: 16, expiryDate: d(133), receivedAt: d(-23) }
    ]
  },
  {
    id: 'prod-41',
    name: 'Chocolate Sublime Clásico 30g',
    category: 'Snacks',
    price: 2.00,
    cost: 1.40,
    stock: 20,
    minStock: 10,
    unit: 'paquete',
    expiryDate: d(194),
    barcode: '7750123000410',
    lots: [
      { id: 'prod-41-l1', quantity: 20, expiryDate: d(194), receivedAt: d(-26) }
    ]
  },
  {
    id: 'prod-42',
    name: 'Caramelos Sayón Limón Bolsa 100g',
    category: 'Snacks',
    price: 3.50,
    cost: 2.50,
    stock: 10,
    minStock: 5,
    unit: 'bolsa',
    expiryDate: d(306),
    barcode: '7750123000427',
    lots: [
      { id: 'prod-42-l1', quantity: 10, expiryDate: d(306), receivedAt: d(-37) }
    ]
  },

  // --- LIMPIEZA Y ASEO (6) ---
  {
    id: 'prod-43',
    name: 'Detergente Bolívar Floral 800g',
    category: 'Limpieza',
    price: 7.20,
    cost: 5.80,
    stock: 11,
    minStock: 6,
    unit: 'bolsa',
    expiryDate: d(481),
    barcode: '7750123000434',
    lots: [
      { id: 'prod-43-l1', quantity: 11, expiryDate: d(481), receivedAt: d(-68) }
    ]
  },
  {
    id: 'prod-44',
    name: 'Lavavajillas Ayudín Limón Pasta 350g',
    category: 'Limpieza',
    price: 3.60,
    cost: 2.80,
    stock: 14,
    minStock: 6,
    unit: 'lata',
    expiryDate: d(580),
    barcode: '7750123000441',
    lots: [
      { id: 'prod-44-l1', quantity: 14, expiryDate: d(580), receivedAt: d(-59) }
    ]
  },
  {
    id: 'prod-45',
    name: 'Lejía Sapolio Clásica 1L',
    category: 'Limpieza',
    price: 3.20,
    cost: 2.30,
    stock: 12,
    minStock: 6,
    unit: 'botella',
    expiryDate: d(555),
    barcode: '7750123000458',
    lots: [
      { id: 'prod-45-l1', quantity: 12, expiryDate: d(555), receivedAt: d(-54) }
    ]
  },
  {
    id: 'prod-46',
    name: 'Jabón Bolívar Rosado 180g',
    category: 'Limpieza',
    price: 2.80,
    cost: 2.00,
    stock: 15,
    minStock: 8,
    unit: 'paquete',
    expiryDate: d(602),
    barcode: '7750123000465',
    lots: [
      { id: 'prod-46-l1', quantity: 15, expiryDate: d(602), receivedAt: d(-54) }
    ]
  },
  {
    id: 'prod-47',
    name: 'Papel Higiénico Paracas Doble Hoja x 4',
    category: 'Limpieza',
    price: 5.50,
    cost: 4.20,
    stock: 16,
    minStock: 8,
    unit: 'paquete',
    expiryDate: d(816),
    barcode: '7750123000472',
    lots: [
      { id: 'prod-47-l1', quantity: 16, expiryDate: d(816), receivedAt: d(-37) }
    ]
  },
  {
    id: 'prod-48',
    name: 'Papel Toalla Nova Clásico x 2',
    category: 'Limpieza',
    price: 4.80,
    cost: 3.60,
    stock: 10,
    minStock: 5,
    unit: 'paquete',
    expiryDate: d(816),
    barcode: '7750123000489',
    lots: [
      { id: 'prod-48-l1', quantity: 10, expiryDate: d(816), receivedAt: d(-37) }
    ]
  }
];

export const INITIAL_CUSTOMERS: CustomerFiado[] = [
  {
    id: 'cust-1',
    name: 'Doña Carmen Rosa',
    reference: 'Frente al parque, casa azul',
    phone: '987654321',
    balance: 135.50,
    creditLimit: 100.00, // Supera tope (ROJO)
    lastPaymentDaysAgo: 12,
    movements: [
      { id: 'm-1', date: d(-2), description: 'Compra mostrador (Aceite, Arroz, Leche)', amount: 35.50, ticketNumber: 'TK-0018' },
      { id: 'm-2', date: d(-12), description: 'Abono en efectivo', amount: -20.00, method: 'Efectivo' },
      { id: 'm-3', date: d(-14), description: 'Compra mostrador (Huevos, Gaseosa)', amount: 45.00, ticketNumber: 'TK-0012' },
      { id: 'm-4', date: d(-20), description: 'Saldo anterior acumulado', amount: 75.00 }
    ]
  },
  {
    id: 'cust-4',
    name: "Javier 'El Mecánico'",
    reference: 'Taller Mz F Lote 3',
    phone: '976543210',
    balance: 125.00,
    creditLimit: 120.00, // Supera tope (ROJO)
    lastPaymentDaysAgo: 18,
    movements: [
      { id: 'm-8', date: d(-7), description: 'Gaseosas y Cervezas fin de semana', amount: 55.00, ticketNumber: 'TK-0015' },
      { id: 'm-9', date: d(-18), description: 'Abono Yape', amount: -30.00, method: 'Yape' },
      { id: 'm-10', date: d(-23), description: 'Abarrotes semanales', amount: 100.00, ticketNumber: 'TK-0008' }
    ]
  },
  {
    id: 'cust-2',
    name: 'Don Lucho Mendoza',
    reference: 'Esquina Mz B Lote 8',
    phone: '991234567',
    balance: 88.00,
    creditLimit: 100.00, // 88% del tope (ÁMBAR)
    lastPaymentDaysAgo: 6,
    movements: [
      { id: 'm-5', date: d(-6), description: 'Abono recibido (Yape)', amount: -30.00, method: 'Yape' },
      { id: 'm-6', date: d(-9), description: 'Compra mostrador (Atún, Fideos)', amount: 28.00, ticketNumber: 'TK-0014' },
      { id: 'm-7', date: d(-18), description: 'Saldo anterior', amount: 90.00 }
    ]
  },
  {
    id: 'cust-5',
    name: 'Profesora Betty',
    reference: 'Colegio inicial, 2do piso',
    phone: '998877665',
    balance: 62.00,
    creditLimit: 100.00, // 62% del tope (VERDE)
    lastPaymentDaysAgo: 4,
    movements: [
      { id: 'm-11', date: d(-4), description: 'Abono recibido en efectivo', amount: -25.00, method: 'Efectivo' },
      { id: 'm-12', date: d(-6), description: 'Galletas y Leches para refrigerio', amount: 37.00, ticketNumber: 'TK-0016' },
      { id: 'm-13', date: d(-10), description: 'Abarrotes', amount: 50.00 }
    ]
  },
  {
    id: 'cust-3',
    name: 'Sra. Gladys Torres',
    reference: 'Pasaje Los Rosales 104',
    phone: '983456789',
    balance: 45.00,
    creditLimit: 120.00, // 37.5% del tope (VERDE)
    lastPaymentDaysAgo: 2,
    movements: [
      { id: 'm-14', date: d(-2), description: 'Abono recibido (Plin)', amount: -40.00, method: 'Plin' },
      { id: 'm-15', date: d(-3), description: 'Compra mostrador (Detergente, Arroz)', amount: 25.00, ticketNumber: 'TK-0017' },
      { id: 'm-16', date: d(-13), description: 'Saldo inicial', amount: 60.00 }
    ]
  }
];

// Helper to seed initial sales so single source of truth is 100% consistent from start
/** Último ticket usado por las ventas de demo (TK-0001 a TK-0005). */
export const SEED_TICKET_COUNTER = 5;

const line = (p: Product, quantity: number): SaleItem => ({
  productId: p.id,
  name: p.name,
  unit: p.unit,
  price: p.price,
  quantity
});

export function createSeedSales(): SaleTransaction[] {
  const p15 = INITIAL_PRODUCTS.find(p => p.id === 'prod-15')!; // Leche Gloria 4.30
  const p34 = INITIAL_PRODUCTS.find(p => p.id === 'prod-34')!; // Pan Francés 3.00
  const p14 = INITIAL_PRODUCTS.find(p => p.id === 'prod-14')!; // Huevos 8.50
  const p23 = INITIAL_PRODUCTS.find(p => p.id === 'prod-23')!; // Inka Kola 3.00
  const p02 = INITIAL_PRODUCTS.find(p => p.id === 'prod-02')!; // Azúcar 4.20
  const p01 = INITIAL_PRODUCTS.find(p => p.id === 'prod-01')!; // Arroz 4.80

  return [
    {
      id: `seed-sale-${TODAY}-01`,
      ticketNumber: 'TK-0001',
      timestamp: limaTimeToISO(TODAY, 7, 15),
      items: [
        line(p34, 2), // 6.00
        line(p15, 1)  // 4.30
      ],
      total: 10.30,
      paymentMethod: 'Efectivo',
      amountPaid: 10.30,
      change: 0,
      status: 'COMPLETED',
      deducted: { 'prod-34': 2, 'prod-15': 1 }
    },
    {
      id: `seed-sale-${TODAY}-02`,
      ticketNumber: 'TK-0002',
      timestamp: limaTimeToISO(TODAY, 7, 45),
      items: [
        line(p14, 1), // 8.50
        line(p02, 2)  // 8.40
      ],
      total: 16.90,
      paymentMethod: 'Yape',
      amountPaid: 16.90,
      change: 0,
      status: 'COMPLETED',
      deducted: { 'prod-14': 1, 'prod-02': 2 }
    },
    {
      id: `seed-sale-${TODAY}-03`,
      ticketNumber: 'TK-0003',
      timestamp: limaTimeToISO(TODAY, 8, 20),
      items: [
        line(p23, 2), // 6.00
        line(p15, 2)  // 8.60
      ],
      total: 14.60,
      paymentMethod: 'Efectivo',
      amountPaid: 20.00,
      change: 5.40,
      status: 'COMPLETED',
      deducted: { 'prod-23': 2, 'prod-15': 2 }
    },
    {
      id: `seed-sale-${TODAY}-04`,
      ticketNumber: 'TK-0004',
      timestamp: limaTimeToISO(TODAY, 9, 10),
      items: [
        line(p34, 3), // 9.00
        line(p14, 1)  // 8.50
      ],
      total: 17.50,
      paymentMethod: 'Plin',
      amountPaid: 17.50,
      change: 0,
      status: 'COMPLETED',
      deducted: { 'prod-34': 3, 'prod-14': 1 }
    },
    {
      id: `seed-sale-${TODAY}-05`,
      ticketNumber: 'TK-0005',
      timestamp: limaTimeToISO(TODAY, 10, 0),
      items: [
        line(p15, 3), // 12.90
        line(p23, 1)  // 3.00
      ],
      total: 15.90,
      paymentMethod: 'Efectivo',
      amountPaid: 50.00,
      change: 34.10,
      status: 'COMPLETED',
      deducted: { 'prod-15': 3, 'prod-23': 1 }
    }
  ];
}
