import React, { createContext, useContext, useState, useEffect, useMemo, useRef, ReactNode, useCallback } from 'react';
import {
  Product,
  CustomerFiado,
  CartItem,
  SaleTransaction,
  PaymentMethod,
  ActiveTab,
  StockAdjustmentRecord,
  Lot,
  ProductCategory,
  UnitOfMeasure,
  BodegaProfile
} from '../types';
import { INITIAL_PRODUCTS, INITIAL_CUSTOMERS, createSeedSales, SEED_TICKET_COUNTER } from '../data/mockData';
import {
  getStockStatus,
  getExpiryDetails,
  calculateSuggestedOrderQty,
  getTodayISO,
  formatLongDate,
  getUnitPluralName
} from '../utils/helpers';
import { newId } from '../domain/ids';
import { round2 } from '../domain/money';
import { addLot, adjustToCount, deductStockFefo, restoreStockToLots, withLots } from '../domain/inventory';
import { addFiadoPurchase, applyAbono, removeFiadoPurchase } from '../domain/fiados';
import { cartTotalOf, completedSalesOn, formatTicket, planDeduction, toSaleItems, topSellers } from '../domain/sales';
import {
  clearBodegaData,
  loadBodegaData,
  loadDeviceSettings,
  saveBodegaData,
  saveDeviceSettings
} from '../data/storage';
import { db } from '../firebase';
import { subscribeBodega, writeChanges, uploadAll, SyncedData } from '../data/cloudSync';
import { LoadingScreen } from '../auth/LoadingScreen';
import { Onboarding } from '../onboarding/Onboarding';
import { starterData, StartChoice } from '../data/starters';
import type { PlanId } from '../domain/plans';
import { DEMO_PROFILE, cleanName, cleanPersonName, normalizeMethods } from '../domain/profile';

type InventoryFilter = 'todos' | 'agotados' | 'bajos' | 'vencidos' | 'por_vencer';
type ToastType = 'info' | 'warning' | 'success' | 'danger';

export interface TopSeller {
  productId: string;
  name: string;
  unit: UnitOfMeasure;
  unitsSold: number;
  totalSalesSol: number;
}

/** Lo que se puede cambiar de un producto. El vencimiento NO: sale de sus lotes. */
export type ProductEdit = Partial<Pick<Product, 'name' | 'price' | 'cost' | 'minStock' | 'barcode'>>;

interface BodegaContextType {
  // Navegación
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  inventoryFilterInitial: InventoryFilter;
  setInventoryFilterInitial: (filter: InventoryFilter) => void;

  // Productos e inventario
  products: Product[];
  stockCounts: { agotados: number; bajos: number; ok: number; total: number };
  expiryCounts: { vencidos: number; porVencer: number; vigente: number; total: number };
  addProduct: (data: NewProductInput) => { ok: boolean; error?: string };
  receiveStock: (productId: string, quantityToAdd: number, newExpiryDate: string) => void;
  adjustStockCount: (adjustments: { productId: string; physicalCount: number }[]) => void;
  reportMerma: (productId: string, quantity: number, reason: string) => void;
  editProduct: (productId: string, updates: ProductEdit) => void;
  deleteProduct: (productId: string) => void;
  stockAdjustments: StockAdjustmentRecord[];
  supplierOrderItems: { product: Product; suggestedQty: number }[];

  // Mostrador
  cart: CartItem[];
  addToCart: (product: Product, quantity?: number) => void;
  removeFromCart: (productId: string) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  cartTotal: number;
  cartItemsCount: number;

  // Ventas
  sales: SaleTransaction[];
  processSale: (paymentMethod: PaymentMethod, amountPaid?: number, customerId?: string) => Promise<{ success: boolean; ticketNumber: string }>;
  undoLastSale: () => void;
  canUndoSale: boolean;
  undoTimeRemaining: number;
  lastSaleSummary: { ticketNumber: string; total: number; paymentMethod: PaymentMethod; isUndo: boolean } | null;
  salesTodayTotal: number;
  ticketsTodayCount: number;
  salesByMethod: Record<PaymentMethod, number>;
  topProducts: TopSeller[];

  // Fiados
  customers: CustomerFiado[];
  fiadosSummary: { totalDebt: number; debtorCount: number; overLimitCount: number };
  registerAbono: (customerId: string, amount: number, method: PaymentMethod) => { changeDue: number };
  addCustomer: (name: string, reference: string, phone: string, creditLimit: number) => void;
  updateCreditLimit: (customerId: string, newLimit: number) => void;

  // Sistema
  isOnline: boolean;
  /** 'nube': se guarda en Firestore con la cuenta; 'equipo': solo en este dispositivo. */
  storageMode: 'nube' | 'equipo';
  shift: string;
  cashier: string;
  profile: BodegaProfile;
  updateProfile: (changes: Partial<Pick<BodegaProfile, 'ownerName' | 'bodegaName' | 'paymentMethods'>>) => void;
  acceptedPaymentMethods: PaymentMethod[];
  usesFiado: boolean;
  currentPlan: PlanId;
  toggleShift: () => void;
  currentDateFormatted: string;
  exportBackupJSON: () => string;
  importBackupJSON: (jsonString: string) => boolean;
  resetToDemoData: () => void;

  // Avisos
  toastAlert: { id: string; message: string; type: ToastType } | null;
  showToast: (message: string, type?: ToastType) => void;
  clearToast: () => void;
}

export interface NewProductInput {
  name: string;
  category: ProductCategory;
  unit: UnitOfMeasure;
  price: number;
  cost: number;
  minStock: number;
  barcode: string;
  initialStock: number;
  expiryDate: string; // obligatorio si initialStock > 0
}

const BodegaContext = createContext<BodegaContextType | undefined>(undefined);

/**
 * Estado y reglas de la bodega para las pantallas.
 * - Las reglas viven en src/domain (funciones puras con pruebas).
 * - El guardado vive en src/data/storage (hoy localStorage; mañana la base de datos).
 * - Aquí solo se conectan: se calcula con el estado vigente y luego se actualiza.
 *   Los updaters de setState son puros (en StrictMode corren dos veces).
 */
export const BodegaProvider: React.FC<{ children: ReactNode; uid?: string; ownerHint?: string }> = ({ children, uid, ownerHint }) => {
  const cloud = Boolean(uid && db);
  const [activeTab, setActiveTab] = useState<ActiveTab>('hoy');
  const [inventoryFilterInitial, setInventoryFilterInitial] = useState<InventoryFilter>('todos');

  const saved = useMemo(() => loadBodegaData(), []);
  const savedSettings = useMemo(() => loadDeviceSettings(), []);

  const [products, setProducts] = useState<Product[]>(() => saved?.products ?? INITIAL_PRODUCTS);
  const [customers, setCustomers] = useState<CustomerFiado[]>(() => saved?.customers ?? INITIAL_CUSTOMERS);
  const [sales, setSales] = useState<SaleTransaction[]>(() => saved?.sales ?? createSeedSales());
  const [stockAdjustments, setStockAdjustments] = useState<StockAdjustmentRecord[]>(() => saved?.stockAdjustments ?? []);
  const [ticketCounter, setTicketCounter] = useState<number>(() => saved?.ticketCounter ?? SEED_TICKET_COUNTER);
  // Sin perfil (cuentas anteriores al registro o modo local) se usa el de la demo
  const [savedProfile, setSavedProfile] = useState<BodegaProfile | undefined>(() => saved?.profile);
  const profile = savedProfile ?? DEMO_PROFILE;

  const [cart, setCart] = useState<CartItem[]>([]);

  const [lastCompletedSale, setLastCompletedSale] = useState<SaleTransaction | null>(null);
  const [undoTimeRemaining, setUndoTimeRemaining] = useState<number>(0);
  const [lastSaleSummary, setLastSaleSummary] = useState<BodegaContextType['lastSaleSummary']>(null);

  const [isOnline, setIsOnline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));

  const [shift, setShift] = useState<string>(() => savedSettings?.shift ?? 'Mañana');

  const [toastAlert, setToastAlert] = useState<BodegaContextType['toastAlert']>(null);

  // ---------- Avisos ----------
  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    setToastAlert({ id: newId('toast'), message, type });
  }, []);
  const clearToast = useCallback(() => setToastAlert(null), []);

  useEffect(() => {
    if (!toastAlert) return;
    const timer = setTimeout(() => setToastAlert(null), 3500);
    return () => clearTimeout(timer);
  }, [toastAlert]);

  // ---------- Nube (Firestore) ----------
  // Lo último que se sabe que está en la nube. Se compara contra el estado para escribir solo lo que cambió.
  const lastSynced = useRef<SyncedData | null>(null);
  const [cloudReady, setCloudReady] = useState(!cloud);
  const [needsFirstConnection, setNeedsFirstConnection] = useState(false);

  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  const applyData = useCallback((data: SyncedData) => {
    lastSynced.current = data;
    setProducts(data.products);
    setCustomers(data.customers);
    setSales(data.sales);
    setStockAdjustments(data.stockAdjustments);
    setTicketCounter(data.ticketCounter);
    setSavedProfile(data.profile);
    setCloudReady(true);
    setNeedsFirstConnection(false);
    setNeedsOnboarding(false);
  }, []);

  useEffect(() => {
    if (!cloud || !uid || !db) return;
    return subscribeBodega(
      db,
      uid,
      (remote, { exists, fromCache }) => {
        if (exists) return applyData(remote);
        // Bodega nueva. Sin confirmación del servidor no se crea nada: podría pisar datos de otro equipo.
        if (fromCache) return setNeedsFirstConnection(true);
        setNeedsFirstConnection(false);
        setNeedsOnboarding(true);
      },
      (e) => {
        console.error('Error al leer la bodega en la nube', e);
        showToast('No se pudo leer tu bodega en la nube.', 'danger');
      }
    );
  }, [cloud, uid, applyData, showToast]);

  /** Final del registro: se crea la bodega en la nube con lo que eligió la persona. */
  const completeOnboarding = (newProfile: BodegaProfile, start: StartChoice) => {
    if (!db || !uid) return;
    const initial: SyncedData = { ...starterData(start), profile: newProfile };
    uploadAll(db, uid, initial);
    applyData(initial);
  };

  // ---------- Guardado ----------
  useEffect(() => {
    const data: SyncedData = { products, customers, sales, stockAdjustments, ticketCounter, profile: savedProfile };
    if (!cloud) {
      saveBodegaData(data);
      return;
    }
    if (!cloudReady || !db || !uid || !lastSynced.current) return;
    writeChanges(db, uid, lastSynced.current, data);
    lastSynced.current = data;
  }, [cloud, cloudReady, uid, products, customers, sales, stockAdjustments, ticketCounter, savedProfile]);

  useEffect(() => {
    saveDeviceSettings({ shift, cashier: profile.ownerName });
  }, [shift, profile.ownerName]);

  // ---------- Conexión real (sin simulaciones) ----------
  useEffect(() => {
    const on = () => {
      setIsOnline(true);
      showToast('Volvió la conexión a internet.', 'success');
    };
    const off = () => {
      setIsOnline(false);
      showToast('Sin internet. Puedes seguir vendiendo: todo se guarda en este equipo.', 'warning');
    };
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, [showToast]);

  // ---------- Derivados ----------
  const stockCounts = useMemo(() => {
    const c = { agotados: 0, bajos: 0, ok: 0, total: products.length };
    products.forEach((p) => {
      const s = getStockStatus(p);
      if (s === 'Agotado') c.agotados++;
      else if (s === 'Bajo') c.bajos++;
      else c.ok++;
    });
    return c;
  }, [products]);

  const expiryCounts = useMemo(() => {
    // Solo lo que está en el estante: un producto sin stock no está "vigente" ni "vencido"
    const onShelf = products.filter((p) => p.stock > 0);
    const c = { vencidos: 0, porVencer: 0, vigente: 0, total: onShelf.length };
    onShelf.forEach((p) => {
      const s = getExpiryDetails(p).status;
      if (s === 'Vencido') c.vencidos++;
      else if (s === 'Por vencer') c.porVencer++;
      else c.vigente++;
    });
    return c;
  }, [products]);

  const fiadosSummary = useMemo(() => {
    let totalDebt = 0;
    let debtorCount = 0;
    let overLimitCount = 0;
    customers.forEach((c) => {
      if (c.balance > 0) {
        debtorCount++;
        totalDebt += c.balance;
      }
      if (c.balance > c.creditLimit) overLimitCount++;
    });
    return { totalDebt: round2(totalDebt), debtorCount, overLimitCount };
  }, [customers]);

  const cartTotal = useMemo(() => cartTotalOf(cart), [cart]);
  const cartItemsCount = useMemo(() => cart.reduce((n, i) => n + i.quantity, 0), [cart]);

  const supplierOrderItems = useMemo(
    () =>
      products
        .filter((p) => p.stock < p.minStock)
        .map((p) => ({ product: p, suggestedQty: calculateSuggestedOrderQty(p) }))
        .sort((a, b) => a.product.stock - b.product.stock),
    [products]
  );

  const todaySales = useMemo(() => completedSalesOn(sales, getTodayISO()), [sales]);
  const salesTodayTotal = useMemo(() => round2(todaySales.reduce((n, s) => n + s.total, 0)), [todaySales]);
  const salesByMethod = useMemo(() => {
    const b: Record<PaymentMethod, number> = { Efectivo: 0, Yape: 0, Plin: 0, Fiado: 0 };
    todaySales.forEach((s) => (b[s.paymentMethod] = round2(b[s.paymentMethod] + s.total)));
    return b;
  }, [todaySales]);
  const topProducts = useMemo(() => topSellers(todaySales, 5), [todaySales]);

  // ---------- Deshacer: cuenta regresiva ----------
  useEffect(() => {
    if (undoTimeRemaining > 0) {
      const timer = setTimeout(() => setUndoTimeRemaining((n) => n - 1), 1000);
      return () => clearTimeout(timer);
    }
    setLastCompletedSale(null);
  }, [undoTimeRemaining]);

  // ---------- Canasta ----------
  const addToCart = (product: Product, quantity = 1) => {
    const stockStatus = getStockStatus(product);
    if (getExpiryDetails(product).status === 'Vencido') {
      showToast(`¡Cuidado! "${product.name}" está vencido. Mejor no venderlo.`, 'danger');
    } else if (stockStatus === 'Agotado') {
      showToast(`"${product.name}" figura con 0 unidades.`, 'warning');
    } else if (stockStatus === 'Bajo') {
      showToast(
        `Quedan solo ${product.stock} ${product.stock === 1 ? product.unit : getUnitPluralName(product.unit)} de "${product.name}".`,
        'info'
      );
    }
    setCart((prev) =>
      prev.some((i) => i.product.id === product.id)
        ? prev.map((i) => (i.product.id === product.id ? { ...i, quantity: i.quantity + quantity } : i))
        : [...prev, { product, quantity }]
    );
  };

  const removeFromCart = (productId: string) => setCart((prev) => prev.filter((i) => i.product.id !== productId));

  const updateCartQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) return removeFromCart(productId);
    setCart((prev) => prev.map((i) => (i.product.id === productId ? { ...i, quantity } : i)));
  };

  const clearCart = () => setCart([]);

  // ---------- Venta ----------
  const processSale = async (
    paymentMethod: PaymentMethod,
    amountPaid?: number,
    customerId?: string
  ): Promise<{ success: boolean; ticketNumber: string }> => {
    if (cart.length === 0) return { success: false, ticketNumber: '' };

    const ticketNumber = formatTicket(ticketCounter + 1);
    const total = cartTotal;
    const today = getTodayISO();
    const { deducted, deductedLots } = planDeduction(cart, products);

    const sale: SaleTransaction = {
      id: newId('sale'),
      ticketNumber,
      timestamp: new Date().toISOString(),
      items: toSaleItems(cart),
      total,
      paymentMethod,
      amountPaid: round2(amountPaid ?? total),
      change: amountPaid && amountPaid > total ? round2(amountPaid - total) : 0,
      customerId,
      status: 'COMPLETED',
      deducted,
      deductedLots
    };

    setTicketCounter((n) => n + 1);
    setProducts((prev) => prev.map((p) => (deducted[p.id] === undefined ? p : deductStockFefo(p, deducted[p.id]))));
    setSales((prev) => [sale, ...prev]);

    if (paymentMethod === 'Fiado' && customerId) {
      const description = `Compra fiada (${cart.map((i) => `${i.quantity} ${i.product.name}`).join(', ')})`;
      const movementId = newId('mov');
      setCustomers((prev) =>
        prev.map((c) => (c.id === customerId ? addFiadoPurchase(c, total, description, ticketNumber, movementId, today) : c))
      );
    }

    showToast(`Venta cobrada (${ticketNumber} · ${paymentMethod}).`, 'success');
    setLastCompletedSale(sale);
    setUndoTimeRemaining(5);
    setLastSaleSummary({ ticketNumber, total, paymentMethod, isUndo: false });
    clearCart();
    return { success: true, ticketNumber };
  };

  const undoLastSale = () => {
    const sale = lastCompletedSale;
    if (!sale) return;
    const today = getTodayISO();

    setProducts((prev) =>
      prev.map((p) => {
        const units = sale.deducted?.[p.id] ?? 0;
        return units > 0 ? restoreStockToLots(p, units, sale.deductedLots?.[p.id], today) : p;
      })
    );
    // El ticket queda anulado (no se borra ni se reutiliza su número)
    setSales((prev) => prev.map((s) => (s.id === sale.id ? { ...s, status: 'ANULADO' } : s)));
    if (sale.paymentMethod === 'Fiado' && sale.customerId) {
      setCustomers((prev) =>
        prev.map((c) => (c.id === sale.customerId ? removeFiadoPurchase(c, sale.total, sale.ticketNumber) : c))
      );
    }

    setLastCompletedSale(null);
    setUndoTimeRemaining(0);
    setLastSaleSummary({ ticketNumber: sale.ticketNumber, total: sale.total, paymentMethod: sale.paymentMethod, isUndo: true });
    showToast(`Venta ${sale.ticketNumber} anulada. El stock volvió a su lugar.`, 'info');
  };

  // ---------- Inventario ----------
  const receiveStock = (productId: string, quantityToAdd: number, newExpiryDate: string) => {
    const qty = Math.floor(quantityToAdd);
    if (!newExpiryDate) {
      showToast('Indica la fecha de vencimiento del lote nuevo.', 'danger');
      return;
    }
    if (qty <= 0) {
      showToast('La cantidad recibida debe ser mayor que 0.', 'danger');
      return;
    }
    const lot: Lot = { id: newId('lot'), quantity: qty, expiryDate: newExpiryDate, receivedAt: getTodayISO() };
    setProducts((prev) => prev.map((p) => (p.id === productId ? addLot(p, lot) : p)));
    showToast(`Recibido: +${qty} unidades.`, 'success');
  };

  const adjustStockCount = (adjustments: { productId: string; physicalCount: number }[]) => {
    if (adjustments.length === 0) return;
    const today = getTodayISO();
    const timestamp = new Date().toISOString();

    // Se calcula con el estado vigente, fuera del updater
    const records: StockAdjustmentRecord[] = [];
    const updated = new Map<string, Product>();
    for (const adj of adjustments) {
      const p = products.find((x) => x.id === adj.productId);
      if (!p) continue;
      const next = adjustToCount(p, adj.physicalCount, newId('lot'), today);
      updated.set(p.id, next);
      records.push({
        id: newId('adj'),
        timestamp,
        productId: p.id,
        productName: p.name,
        previousStock: p.stock,
        physicalCount: next.stock,
        difference: next.stock - p.stock
      });
    }

    setProducts((prev) => prev.map((p) => updated.get(p.id) ?? p));
    setStockAdjustments((prev) => [...records, ...prev]);
    showToast(`Conteo guardado (${records.length} ${records.length === 1 ? 'producto' : 'productos'}).`, 'success');
  };

  const reportMerma = (productId: string, quantity: number, reason: string) => {
    const p = products.find((x) => x.id === productId);
    if (!p) return;
    const qty = Math.min(Math.floor(quantity), p.stock);
    if (qty <= 0) {
      showToast('No hay unidades para retirar.', 'warning');
      return;
    }
    // Sale primero lo que vence antes (normalmente, lo vencido)
    setProducts((prev) => prev.map((x) => (x.id === productId ? deductStockFefo(x, qty) : x)));
    showToast(`Merma registrada: −${qty} (${reason}).`, 'warning');
  };

  const addProduct = (data: NewProductInput): { ok: boolean; error?: string } => {
    const name = data.name.trim().replace(/\s+/g, ' ');
    const barcode = data.barcode.trim();
    if (!name) return { ok: false, error: 'Escribe el nombre del producto.' };
    if (data.price <= 0) return { ok: false, error: 'El precio de venta debe ser mayor que 0.' };
    if (data.initialStock > 0 && !data.expiryDate) {
      return { ok: false, error: 'Si entra con stock, indica la fecha de vencimiento.' };
    }
    if (products.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
      return { ok: false, error: `Ya existe "${name}". Búscalo en la lista.` };
    }
    if (barcode && products.some((p) => p.barcode === barcode)) {
      return { ok: false, error: 'Ese código de barras ya es de otro producto.' };
    }

    const id = newId('prod');
    const lots: Lot[] =
      data.initialStock > 0
        ? [{ id: newId('lot'), quantity: Math.floor(data.initialStock), expiryDate: data.expiryDate, receivedAt: getTodayISO() }]
        : [];
    const product = withLots(
      {
        id,
        name,
        category: data.category,
        unit: data.unit,
        price: round2(data.price),
        cost: round2(data.cost),
        stock: 0,
        minStock: Math.max(0, Math.floor(data.minStock)),
        barcode,
        expiryDate: data.expiryDate,
        lots: []
      },
      lots
    );
    setProducts((prev) => [product, ...prev]);
    showToast(`"${name}" agregado a tus productos.`, 'success');
    return { ok: true };
  };

  const editProduct = (productId: string, updates: ProductEdit) => {
    const clean: ProductEdit = { ...updates };
    if (clean.price !== undefined) clean.price = round2(Math.max(0, clean.price));
    if (clean.cost !== undefined) clean.cost = round2(Math.max(0, clean.cost));
    if (clean.minStock !== undefined) clean.minStock = Math.max(0, Math.floor(clean.minStock));
    setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, ...clean } : p)));
    showToast('Producto actualizado.', 'success');
  };

  const deleteProduct = (productId: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
    showToast('Producto eliminado.', 'info');
  };

  // ---------- Fiados ----------
  const registerAbono = (customerId: string, amount: number, method: PaymentMethod): { changeDue: number } => {
    const c = customers.find((x) => x.id === customerId);
    if (!c || amount <= 0) return { changeDue: 0 };
    // Se calcula fuera del updater, así el vuelto devuelto siempre es el correcto
    const result = applyAbono(c, amount, method, newId('mov'), getTodayISO());
    setCustomers((prev) => prev.map((x) => (x.id === customerId ? result.customer : x)));
    showToast(`Abono de S/ ${result.applied.toFixed(2)} registrado.`, 'success');
    return { changeDue: result.changeDue };
  };

  const addCustomer = (name: string, reference: string, phone: string, creditLimit: number) => {
    const customer: CustomerFiado = {
      id: newId('cust'),
      name,
      reference,
      phone,
      balance: 0,
      creditLimit: round2(creditLimit),
      movements: []
    };
    setCustomers((prev) => [customer, ...prev]);
    showToast(`"${name}" ya está en tu cuaderno.`, 'success');
  };

  const updateCreditLimit = (customerId: string, newLimit: number) => {
    setCustomers((prev) => prev.map((c) => (c.id === customerId ? { ...c, creditLimit: round2(Math.max(0, newLimit)) } : c)));
    showToast('Tope de fiado actualizado.', 'info');
  };

  // ---------- Sistema ----------
  const toggleShift = () => {
    const nextShift = shift === 'Mañana' ? 'Tarde' : 'Mañana';
    setShift(nextShift);
    showToast(`Turno ${nextShift}.`, 'info');
  };

  /** Cambiar los datos del registro (desde Ajustes). */
  const updateProfile = (changes: Partial<Pick<BodegaProfile, 'ownerName' | 'bodegaName' | 'paymentMethods'>>) => {
    const next: BodegaProfile = {
      ...profile,
      ...changes,
      ownerName: cleanPersonName(changes.ownerName ?? profile.ownerName),
      bodegaName: cleanName(changes.bodegaName ?? profile.bodegaName),
      paymentMethods: normalizeMethods(changes.paymentMethods ?? profile.paymentMethods),
      createdAt: profile.createdAt || new Date().toISOString()
    };
    setSavedProfile(next);
    showToast('Datos de tu bodega guardados.', 'success');
  };

  const exportBackupJSON = (): string =>
    JSON.stringify(
      { schema: 3, exportedAt: new Date().toISOString(), products, customers, sales, stockAdjustments, ticketCounter },
      null,
      2
    );

  const importBackupJSON = (jsonString: string): boolean => {
    try {
      const data = JSON.parse(jsonString);
      if (data && Array.isArray(data.products) && Array.isArray(data.customers)) {
        setProducts(data.products);
        setCustomers(data.customers);
        if (Array.isArray(data.sales)) setSales(data.sales);
        if (Array.isArray(data.stockAdjustments)) setStockAdjustments(data.stockAdjustments);
        if (typeof data.ticketCounter === 'number') setTicketCounter(data.ticketCounter);
        showToast('Copia de seguridad restaurada.', 'success');
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    showToast('El archivo de respaldo no es válido.', 'danger');
    return false;
  };

  const resetToDemoData = () => {
    clearBodegaData();
    setProducts(INITIAL_PRODUCTS);
    setCustomers(INITIAL_CUSTOMERS);
    setSales(createSeedSales());
    setStockAdjustments([]);
    setTicketCounter(SEED_TICKET_COUNTER);
    setCart([]);
    showToast('Se restableció la demo.', 'info');
  };

  if (cloud && needsOnboarding) {
    return <Onboarding defaultOwnerName={ownerHint} onComplete={completeOnboarding} />;
  }

  if (cloud && !cloudReady) {
    return needsFirstConnection ? (
      <LoadingScreen
        message="Conéctate a internet"
        detail="La primera vez en este equipo necesitamos internet para traer tu bodega. Después funciona sin conexión."
      />
    ) : (
      <LoadingScreen message="Cargando tu bodega…" />
    );
  }

  return (
    <BodegaContext.Provider
      value={{
        activeTab,
        setActiveTab,
        inventoryFilterInitial,
        setInventoryFilterInitial,
        products,
        stockCounts,
        expiryCounts,
        addProduct,
        receiveStock,
        adjustStockCount,
        reportMerma,
        editProduct,
        deleteProduct,
        stockAdjustments,
        supplierOrderItems,
        cart,
        addToCart,
        removeFromCart,
        updateCartQuantity,
        clearCart,
        cartTotal,
        cartItemsCount,
        sales,
        processSale,
        undoLastSale,
        canUndoSale: undoTimeRemaining > 0,
        undoTimeRemaining,
        lastSaleSummary,
        salesTodayTotal,
        ticketsTodayCount: todaySales.length,
        salesByMethod,
        topProducts,
        customers,
        fiadosSummary,
        registerAbono,
        addCustomer,
        updateCreditLimit,
        isOnline,
        storageMode: cloud ? 'nube' : 'equipo',
        shift,
        cashier: profile.ownerName,
        profile,
        updateProfile,
        acceptedPaymentMethods: profile.paymentMethods,
        usesFiado: profile.paymentMethods.includes('Fiado'),
        // Cuentas creadas antes de los planes: Pro
        currentPlan: profile.plan ?? 'pro',
        toggleShift,
        currentDateFormatted: formatLongDate(),
        exportBackupJSON,
        importBackupJSON,
        resetToDemoData,
        toastAlert,
        showToast,
        clearToast
      }}
    >
      {children}
    </BodegaContext.Provider>
  );
};

export const useBodega = () => {
  const context = useContext(BodegaContext);
  if (!context) throw new Error('useBodega debe usarse dentro de BodegaProvider');
  return context;
};
