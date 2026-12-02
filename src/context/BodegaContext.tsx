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
  getUnitPluralName,
  formatUnitPlural
} from '../utils/helpers';
import { newId } from '../domain/ids';
import { upgradeLegacyBarcodes } from '../domain/barcode';
import { round2 } from '../domain/money';
import { addLot, adjustToCount, deductStockFefo, restoreStockToLots, withLots } from '../domain/inventory';
import { addFiadoPurchase, applyAbono, removeFiadoPurchase } from '../domain/fiados';
import { buildSale, cartTotalOf, completedSalesOn, formatTicket, topSellers } from '../domain/sales';
import {
  addToCartLine,
  checkMerma,
  checkNewProduct,
  checkProductEdit,
  checkReceive,
  checkLotExpiry,
  findCartProblems,
  maxSellable,
  parseUnits,
  refreshCart,
  setCartLine
} from '../domain/validation';
import { checkQuickFix, needsExpiryForCount } from '../domain/stockCount';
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

/** Acción que puede traer un aviso: "Sí tengo, corregir" abre la corrección rápida de stock. */
export interface ToastAction {
  kind: 'fix-stock';
  label: string;
  productId: string;
  /** Unidades que la persona quería tener en la canasta. */
  wanted: number;
}

/** Un ajuste de conteo. `expiryDate` solo hace falta si suben unidades de un producto sin lotes. */
export interface CountAdjustment {
  productId: string;
  physicalCount: number;
  expiryDate?: string;
}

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
  receiveStock: (productId: string, quantityToAdd: number, newExpiryDate: string) => { ok: boolean; error?: string };
  adjustStockCount: (adjustments: CountAdjustment[]) => { ok: boolean; error?: string };
  /** "Sí tengo, corregir": ajusta el stock al conteo y deja en la canasta hasta `wanted` unidades. */
  correctStockFromCounter: (productId: string, physicalCount: number, expiryDate: string, wanted: number) => { ok: boolean; error?: string };
  /** Último día (Lima) en que se hizo un conteo en este equipo. */
  lastStockCountDay: string | null;
  reportMerma: (productId: string, quantity: number, reason: string) => { ok: boolean; error?: string };
  editProduct: (productId: string, updates: ProductEdit) => { ok: boolean; error?: string };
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
  processSale: (paymentMethod: PaymentMethod, amountPaid?: number, customerId?: string) => Promise<{ success: boolean; ticketNumber: string; error?: string }>;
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
  toastAlert: { id: string; message: string; type: ToastType; action?: ToastAction } | null;
  showToast: (message: string, type?: ToastType, action?: ToastAction) => void;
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
  const [lastStockCountDay, setLastStockCountDay] = useState<string | null>(() => savedSettings?.lastStockCountDay ?? null);

  const [toastAlert, setToastAlert] = useState<BodegaContextType['toastAlert']>(null);

  // ---------- Avisos ----------
  const showToast = useCallback((message: string, type: ToastType = 'info', action?: ToastAction) => {
    setToastAlert({ id: newId('toast'), message, type, ...(action ? { action } : {}) });
  }, []);
  const clearToast = useCallback(() => setToastAlert(null), []);

  useEffect(() => {
    if (!toastAlert) return;
    // Con un botón, el aviso dura más para que alcance a tocarlo
    const timer = setTimeout(() => setToastAlert(null), toastAlert.action ? 8000 : 3500);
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
    // Si la nube trae códigos viejos de la demo, se corrigen aquí: como difieren de
    // lastSynced, el guardado reescribe solo esos productos (una vez).
    setProducts(upgradeLegacyBarcodes(data.products));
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
    saveDeviceSettings({ shift, cashier: profile.ownerName, ...(lastStockCountDay ? { lastStockCountDay } : {}) });
  }, [shift, profile.ownerName, lastStockCountDay]);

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

  // La canasta siempre muestra el producto vigente (precio y stock de ahora)
  const liveCart = useMemo(() => refreshCart(cart, products), [cart, products]);
  const cartTotal = useMemo(() => cartTotalOf(liveCart), [liveCart]);
  const cartItemsCount = useMemo(() => liveCart.reduce((n, i) => n + i.quantity, 0), [liveCart]);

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
  // Nunca se pone en la canasta más de lo que hay en stock.
  const notEnoughToast = (p: Product, wanted: number) => {
    const max = maxSellable(p);
    showToast(
      max === 0
        ? `El sistema dice que "${p.name}" está agotado.`
        : `El sistema dice que solo quedan ${formatUnitPlural(max, p.unit)} de "${p.name}".`,
      'warning',
      { kind: 'fix-stock', label: 'Sí tengo, corregir', productId: p.id, wanted }
    );
  };

  const addToCart = (product: Product, quantity = 1) => {
    const p = products.find((x) => x.id === product.id);
    if (!p) {
      showToast(`"${product.name}" ya no está en tus productos.`, 'danger');
      return;
    }
    const change = addToCartLine(cart, p, quantity);
    if (change.capped) {
      notEnoughToast(p, (cart.find((i) => i.product.id === p.id)?.quantity ?? 0) + quantity);
    } else if (getExpiryDetails(p).status === 'Vencido') {
      showToast(`¡Cuidado! "${p.name}" está vencido. Mejor no venderlo.`, 'danger');
    } else if (getStockStatus(p) === 'Bajo' && change.quantity === 1) {
      showToast(`Quedan solo ${formatUnitPlural(p.stock, p.unit)} de "${p.name}".`, 'info');
    }
    setCart(change.cart);
  };

  const removeFromCart = (productId: string) => setCart((prev) => prev.filter((i) => i.product.id !== productId));

  const updateCartQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) return removeFromCart(productId);
    const p = products.find((x) => x.id === productId);
    if (!p) return removeFromCart(productId);
    const change = setCartLine(cart, p, quantity);
    if (change.capped) notEnoughToast(p, quantity);
    setCart(change.cart);
  };

  const clearCart = () => setCart([]);

  // ---------- Venta ----------
  const processSale = async (
    paymentMethod: PaymentMethod,
    amountPaid?: number,
    customerId?: string
  ): Promise<{ success: boolean; ticketNumber: string; error?: string }> => {
    if (cart.length === 0) return { success: false, ticketNumber: '', error: 'La canasta está vacía.' };

    const ticketNumber = formatTicket(ticketCounter + 1);
    const today = getTodayISO();
    // Se arma con el stock y los precios vigentes; si algo no cuadra, no se cobra
    const result = buildSale({
      cart,
      products,
      customers,
      acceptedMethods: profile.paymentMethods,
      paymentMethod,
      amountPaid,
      customerId,
      ticketNumber,
      saleId: newId('sale'),
      timestamp: new Date().toISOString()
    });
    if (!result.ok) {
      // Si el problema es el stock, la canasta queda con lo que sí se puede vender
      const problems = findCartProblems(liveCart, products);
      if (problems.length > 0) {
        setCart(
          liveCart.flatMap((i) => {
            const q = Math.min(i.quantity, maxSellable(i.product));
            return q > 0 ? [{ product: i.product, quantity: q }] : [];
          })
        );
      }
      const short = problems.find((x) => x.kind === 'not-enough-stock');
      showToast(
        result.error,
        'danger',
        short ? { kind: 'fix-stock', label: 'Sí tengo, corregir', productId: short.productId, wanted: short.requested } : undefined
      );
      return { success: false, ticketNumber: '', error: result.error };
    }
    const sale = result.value;
    const { deducted, total } = sale;

    setTicketCounter((n) => n + 1);
    setProducts((prev) => prev.map((p) => (deducted[p.id] === undefined ? p : deductStockFefo(p, deducted[p.id]))));
    setSales((prev) => [sale, ...prev]);

    if (paymentMethod === 'Fiado' && customerId) {
      const description = `Compra fiada (${sale.items.map((i) => `${i.quantity} ${i.name}`).join(', ')})`;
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
  // Cada acción valida lo escrito; si algo no es válido, devuelve el error y no cambia nada.
  const receiveStock = (productId: string, quantityToAdd: number, newExpiryDate: string) => {
    const today = getTodayISO();
    if (!products.some((p) => p.id === productId)) return { ok: false, error: 'Ese producto ya no existe.' };
    const check = checkReceive(quantityToAdd, newExpiryDate, today);
    if (!check.ok) {
      showToast(check.error, 'danger');
      return { ok: false, error: check.error };
    }
    const lot: Lot = { id: newId('lot'), quantity: check.value.quantity, expiryDate: check.value.expiryDate, receivedAt: today };
    setProducts((prev) => prev.map((p) => (p.id === productId ? addLot(p, lot) : p)));
    showToast(`Recibido: +${check.value.quantity} unidades.`, 'success');
    return { ok: true };
  };

  /**
   * Aplica conteos ya validados: calcula con el estado vigente (fuera del updater),
   * guarda un StockAdjustmentRecord por producto que cambió y devuelve los productos nuevos.
   */
  const applyCounts = (items: { product: Product; count: number; expiryDate?: string }[]) => {
    const today = getTodayISO();
    const timestamp = new Date().toISOString();
    const records: StockAdjustmentRecord[] = [];
    const updated = new Map<string, Product>();
    for (const { product: p, count, expiryDate } of items) {
      if (p.stock === count) continue;
      const next = adjustToCount(p, count, newId('lot'), today, expiryDate);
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
    if (records.length > 0) {
      setProducts((prev) => prev.map((p) => updated.get(p.id) ?? p));
      setStockAdjustments((prev) => [...records, ...prev]);
    }
    return { updated, records };
  };

  const adjustStockCount = (adjustments: CountAdjustment[]) => {
    const today = getTodayISO();

    // Primero se valida todo: si un conteo no es válido, no se guarda ninguno
    const items: { product: Product; count: number; expiryDate?: string }[] = [];
    for (const adj of adjustments) {
      const p = products.find((x) => x.id === adj.productId);
      const name = p?.name ?? 'un producto';
      const c = parseUnits(adj.physicalCount, 0, 'El conteo');
      let error = c.ok ? undefined : `${c.error} (${name})`;
      if (!error && p && needsExpiryForCount(p, c.value!)) {
        const e = checkLotExpiry(adj.expiryDate ?? '', today);
        if (!e.ok) error = `${e.error} (${name})`;
      }
      if (error) {
        showToast(error, 'danger');
        return { ok: false, error };
      }
      if (p) items.push({ product: p, count: c.value!, expiryDate: adj.expiryDate });
    }

    // Contar sin diferencias también es un conteo: se anota el día
    setLastStockCountDay(today);
    const { records } = applyCounts(items);
    showToast(
      records.length === 0
        ? 'Conteo guardado: todo coincide con el sistema.'
        : `Conteo guardado (${records.length} ${records.length === 1 ? 'producto' : 'productos'}).`,
      'success'
    );
    return { ok: true };
  };

  const correctStockFromCounter = (productId: string, physicalCount: number, expiryDate: string, wanted: number) => {
    const p = products.find((x) => x.id === productId);
    if (!p) return { ok: false, error: 'Ese producto ya no existe.' };
    const check = checkQuickFix(p, physicalCount, expiryDate, getTodayISO());
    if (!check.ok) return { ok: false, error: check.error };

    const { count } = check.value!;
    const { updated } = applyCounts([{ product: p, count, expiryDate: check.value!.expiryDate }]);
    const next = updated.get(p.id) ?? p;

    // La canasta queda con lo que quería vender, sin pasar de lo que ahora hay
    const inCart = Math.min(Math.max(0, Math.floor(wanted)), maxSellable(next));
    setCart(setCartLine(cart, next, inCart).cart);
    showToast(
      count === 0
        ? `Listo: "${p.name}" quedó en 0.`
        : `Listo: ahora hay ${formatUnitPlural(count, p.unit)} de "${p.name}"${inCart > 0 ? ` y ${inCart} en la canasta` : ''}.`,
      'success'
    );
    return { ok: true };
  };

  const reportMerma = (productId: string, quantity: number, reason: string) => {
    const p = products.find((x) => x.id === productId);
    if (!p) return { ok: false, error: 'Ese producto ya no existe.' };
    const check = checkMerma(p, quantity);
    if (!check.ok) {
      showToast(check.error, 'warning');
      return { ok: false, error: check.error };
    }
    // Sale primero lo que vence antes (normalmente, lo vencido)
    setProducts((prev) => prev.map((x) => (x.id === productId ? deductStockFefo(x, check.value) : x)));
    showToast(`Merma registrada: −${check.value} (${reason}).`, 'warning');
    return { ok: true };
  };

  const addProduct = (data: NewProductInput): { ok: boolean; error?: string } => {
    const today = getTodayISO();
    const check = checkNewProduct(data, products, today);
    if (!check.ok) return { ok: false, error: check.error };
    const clean = check.value;

    const lots: Lot[] =
      clean.initialStock > 0
        ? [{ id: newId('lot'), quantity: clean.initialStock, expiryDate: clean.expiryDate, receivedAt: today }]
        : [];
    const product = withLots(
      {
        id: newId('prod'),
        name: clean.name,
        category: data.category,
        unit: data.unit,
        price: clean.price,
        cost: clean.cost,
        stock: 0,
        minStock: clean.minStock,
        barcode: clean.barcode,
        expiryDate: clean.expiryDate,
        lots: []
      },
      lots
    );
    setProducts((prev) => [product, ...prev]);
    showToast(`"${clean.name}" agregado a tus productos.`, 'success');
    return { ok: true };
  };

  const editProduct = (productId: string, updates: ProductEdit) => {
    const p = products.find((x) => x.id === productId);
    if (!p) return { ok: false, error: 'Ese producto ya no existe.' };
    const check = checkProductEdit({
      price: updates.price ?? p.price,
      cost: updates.cost ?? p.cost,
      minStock: updates.minStock ?? p.minStock
    });
    if (!check.ok) return { ok: false, error: check.error };
    const clean: ProductEdit = { ...updates, ...check.value };
    setProducts((prev) => prev.map((x) => (x.id === productId ? { ...x, ...clean } : x)));
    showToast('Producto actualizado.', 'success');
    return { ok: true };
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
        setProducts(upgradeLegacyBarcodes(data.products));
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
        correctStockFromCounter,
        lastStockCountDay,
        adjustStockCount,
        reportMerma,
        editProduct,
        deleteProduct,
        stockAdjustments,
        supplierOrderItems,
        cart: liveCart,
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
