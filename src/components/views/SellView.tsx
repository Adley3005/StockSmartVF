import React, { useState, useMemo } from 'react';
import { useBodega } from '../../context/BodegaContext';
import { FiadoCustomerPicker } from '../sell/FiadoCustomerPicker';
import { ProductCounter } from '../sell/ProductCounter';
import { Product, PaymentMethod } from '../../types';
import { 
  Plus, 
  Minus, 
  Trash2, 
  RotateCcw, 
  Check, 
  X, 
  Receipt, 
  Banknote, 
  Smartphone, 
  BookMarked,
  AlertCircle
} from 'lucide-react';
import { formatCurrency } from '../../utils/helpers';

interface SellViewProps {
  onOpenScanner: () => void;
}

export const SellView: React.FC<SellViewProps> = ({ onOpenScanner }) => {
  const {
    cart,
    addToCart,
    removeFromCart,
    updateCartQuantity,
    clearCart,
    cartTotal,
    cartItemsCount,
    processSale,
    undoLastSale,
    canUndoSale,
    undoTimeRemaining,
    lastSaleSummary,
    customers,
    acceptedPaymentMethods
  } = useBodega();

  // Bottom sheet / Drawer open state for Mobile
  const [isCheckoutDrawerOpen, setIsCheckoutDrawerOpen] = useState(false);

  // Payment form state
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Efectivo');
  const [cashGiven, setCashGiven] = useState<string>('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  // Si el fiado pasa el tope del vecino, hay que confirmarlo antes de anotar
  const [confirmOverLimit, setConfirmOverLimit] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // Quantity modal for long-press / edit
  const [quantityModalProduct, setQuantityModalProduct] = useState<Product | null>(null);
  const [modalQty, setModalQty] = useState<number>(1);

  // Cash change calculation
  const cashGivenNumber = parseFloat(cashGiven) || 0;
  const changeDue = Math.max(0, cashGivenNumber - cartTotal);
  // Campo vacío = pagó exacto (así se cobra al confirmar); solo se bloquea si escribió menos del total
  const isExactOrSufficientCash =
    paymentMethod === 'Efectivo' ? cashGiven.trim() === '' || cashGivenNumber >= cartTotal : true;

  // Selected customer for Fiado details
  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId);
  const willExceedLimit = selectedCustomer ? (selectedCustomer.balance + cartTotal) > selectedCustomer.creditLimit : false;
  // El fiado no se puede anotar sin vecino, ni pasando el tope sin confirmar
  const fiadoBlockedReason =
    paymentMethod !== 'Fiado' ? null
    : !selectedCustomer ? 'Elige a qué vecino se le anota.'
    : willExceedLimit && !confirmOverLimit ? 'Confirma que quieres anotar aunque pase su tope.'
    : null;

  const fiadoPanel = (
    <FiadoCustomerPicker
      customers={customers}
      selectedCustomerId={selectedCustomerId}
      onSelect={setSelectedCustomerId}
      cartTotal={cartTotal}
      confirmOverLimit={confirmOverLimit}
      onConfirmOverLimitChange={setConfirmOverLimit}
    />
  );

  // Abrir el selector de cantidad (se escribe la cantidad exacta)
  const openQuantity = (product: Product) => {
    const existing = cart.find((ci) => ci.product.id === product.id);
    setModalQty(Math.min(existing ? existing.quantity : 1, Math.max(1, product.stock)));
    setQuantityModalProduct(product);
  };
  // Tope del selector: no se puede pedir más de lo que hay
  const modalMax = quantityModalProduct ? Math.max(0, quantityModalProduct.stock) : 0;

  const handleConfirmCustomQty = () => {
    if (quantityModalProduct) {
      if (modalQty <= 0) {
        removeFromCart(quantityModalProduct.id);
      } else {
        const existing = cart.find(ci => ci.product.id === quantityModalProduct.id);
        if (existing) {
          updateCartQuantity(quantityModalProduct.id, modalQty);
        } else {
          addToCart(quantityModalProduct, modalQty);
        }
      }
      setQuantityModalProduct(null);
    }
  };

  // Quick cash bill / coin click
  const handleAddCash = (amount: number) => {
    setCashGiven(amount.toString());
  };

  const handleProcessSale = async () => {
    if (cart.length === 0 || isProcessing || fiadoBlockedReason) return;
    setIsProcessing(true);

    try {
      const finalPaid = paymentMethod === 'Efectivo' ? (cashGivenNumber || cartTotal) : cartTotal;
      const result = await processSale(paymentMethod, finalPaid, paymentMethod === 'Fiado' ? selectedCustomerId : undefined);
      // Si la venta no se hizo (stock, pago), el panel queda abierto para corregir
      if (!result.success) return;
      setIsCheckoutDrawerOpen(false);
      setCashGiven('');
      setSelectedCustomerId('');
      setConfirmOverLimit(false);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="relative pb-28 md:pb-6">
      
      {/* ============================================================ */}
      {/* 5-SECOND UNDO BANNER (CONFIRMACIÓN POST-COBRO)               */}
      {/* ============================================================ */}
      {canUndoSale && lastSaleSummary && !lastSaleSummary.isUndo && (
        <div className="mb-4 bg-slate-900 border-2 border-emerald-500 text-white rounded-2xl p-4 shadow-xl flex items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500 text-slate-950 flex items-center justify-center font-black">
              <Check className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-white">
                Venta registrada ({lastSaleSummary.ticketNumber} · {formatCurrency(lastSaleSummary.total)})
              </p>
              <p className="text-xs text-slate-300">
                Cobrado con {lastSaleSummary.paymentMethod}. Tienes {undoTimeRemaining}s para deshacer.
              </p>
            </div>
          </div>

          <button
            onClick={undoLastSale}
            className="min-h-[44px] px-4 py-2 bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-black text-xs sm:text-sm rounded-xl transition flex items-center gap-1.5 shadow"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Deshacer ({undoTimeRemaining}s)</span>
          </button>
        </div>
      )}

      {/* Main Grid: Products on Left (or full mobile), Cart on Right (Desktop & Tablet) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        
        {/* ============================================================ */}
        {/* LEFT SECTION: SEARCH, FAST SELLERS & PRODUCT CATALOG        */}
        {/* ============================================================ */}
        <div className="md:col-span-7 xl:col-span-8 space-y-4">
          
          <ProductCounter onOpenScanner={onOpenScanner} onOpenQuantity={openQuantity} />
        </div>

        {/* ============================================================ */}
        {/* RIGHT SECTION: CART & CHECKOUT PANEL (DESKTOP DOCK)          */}
        {/* ============================================================ */}
        <div className="hidden md:block md:col-span-5 xl:col-span-4 sticky top-16">
          <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-slate-900">Cobro de Mostrador</h2>
                  <p className="text-xs text-slate-500">{cartItemsCount} productos en ticket</p>
                </div>
              </div>

              {cart.length > 0 && (
                <button
                  onClick={clearCart}
                  className="text-xs text-rose-600 hover:text-rose-700 font-bold flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Vaciar</span>
                </button>
              )}
            </div>

            {/* Cart Items List */}
            <div className="max-h-[35vh] overflow-y-auto space-y-2 pr-1 divide-y divide-slate-100">
              {cart.length === 0 ? (
                <div className="py-10 text-center text-slate-400 space-y-2">
                  <Receipt className="w-10 h-10 mx-auto text-slate-300 stroke-1" />
                  <p className="text-xs font-semibold">Toca un producto para cobrar</p>
                </div>
              ) : (
                cart.map((item) => (
                  <div key={item.product.id} className="pt-2 flex items-center justify-between gap-2">
                    <div className="flex-1 truncate">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {item.product.name}
                      </p>
                      <p className="text-xs text-slate-500 font-mono">
                        {formatCurrency(item.product.price)} c/u
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => updateCartQuantity(item.product.id, item.quantity - 1)}
                        aria-label="Quitar uno"
                        className="w-11 h-11 shrink-0 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold"
                      >
                        <Minus className="w-5 h-5" aria-hidden="true" />
                      </button>
                      <span className="w-7 text-center text-base font-black font-mono">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => addToCart(item.product, 1)}
                        disabled={item.quantity >= item.product.stock}
                        aria-label={item.quantity >= item.product.stock ? 'No quedan más' : 'Agregar uno'}
                        className="w-11 h-11 shrink-0 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold disabled:text-slate-300"
                      >
                        <Plus className="w-5 h-5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="w-16 text-right shrink-0 font-mono text-xs font-black text-slate-900">
                      {formatCurrency(item.product.price * item.quantity)}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Total and Checkout Drawer Form Component */}
            {renderCheckoutForm(
              paymentMethod,
              setPaymentMethod,
              cartTotal,
              cashGiven,
              setCashGiven,
              handleAddCash,
              changeDue,
              fiadoPanel,
              fiadoBlockedReason,
              acceptedPaymentMethods,
              isExactOrSufficientCash,
              handleProcessSale,
              isProcessing,
              cart.length === 0
            )}
          </div>
        </div>

      </div>

      {/* ============================================================ */}
      {/* MOBILE FIXED BOTTOM CART BAR (360-412PX)                     */}
      {/* "N productos · S/ XX.XX · Cobrar" que abre la hoja inferior  */}
      {/* ============================================================ */}
      <div className="md:hidden fixed bottom-16 left-0 right-0 p-3 z-30 pointer-events-none">
        <div className="max-w-md mx-auto pointer-events-auto">
          <button
            onClick={() => setIsCheckoutDrawerOpen(true)}
            disabled={cart.length === 0}
            className={`w-full min-h-[54px] px-5 py-3 rounded-2xl shadow-xl flex items-center justify-between font-black text-sm transition-all active:scale-98 ${
              cart.length > 0
                ? 'bg-ambar text-espresso shadow-espresso/30'
                : 'bg-slate-300 text-slate-600 cursor-not-allowed border border-slate-300'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="bg-espresso/10 text-espresso text-xs px-2 py-0.5 rounded-full font-mono">
                {cartItemsCount} {cartItemsCount === 1 ? 'prod.' : 'prods.'}
              </span>
              <span className="font-mono text-base">
                {formatCurrency(cartTotal)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <span>COBRAR</span>
              <Receipt className="w-4 h-4" />
            </div>
          </button>
        </div>
      </div>

      {/* ============================================================ */}
      {/* MOBILE CHECKOUT BOTTOM SHEET (HOJA INFERIOR)                 */}
      {/* ============================================================ */}
      {isCheckoutDrawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex flex-col justify-end">
          <div className="bg-white rounded-t-3xl max-h-[88vh] overflow-y-auto p-4 sm:p-5 shadow-2xl space-y-4 animate-slide-up">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900">Detalle del Cobro</h3>
                <p className="text-xs text-slate-500">{cartItemsCount} productos seleccionados</p>
              </div>
              <button
                onClick={() => setIsCheckoutDrawerOpen(false)}
                aria-label="Cerrar"
                className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Cart Items in Bottom Sheet */}
            <div className="max-h-44 overflow-y-auto space-y-2 divide-y divide-slate-100 pr-1">
              {cart.map((item) => (
                <div key={item.product.id} className="pt-2 flex items-center justify-between gap-2 text-xs">
                  <div className="flex-1 truncate">
                    <p className="font-bold text-slate-900 truncate">{item.product.name}</p>
                    <p className="text-slate-500 font-mono">{formatCurrency(item.product.price)} c/u</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => updateCartQuantity(item.product.id, item.quantity - 1)}
                        aria-label="Quitar uno"
                      className="w-11 h-11 shrink-0 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold"
                    >
                      <Minus className="w-5 h-5" aria-hidden="true" />
                    </button>
                    <span className="w-5 text-center font-bold font-mono">{item.quantity}</span>
                    <button
                      onClick={() => addToCart(item.product, 1)}
                      disabled={item.quantity >= item.product.stock}
                      aria-label={item.quantity >= item.product.stock ? 'No quedan más' : 'Agregar uno'}
                      className="w-11 h-11 shrink-0 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold disabled:text-slate-300"
                    >
                      <Plus className="w-5 h-5" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="w-14 text-right font-black font-mono">
                    {formatCurrency(item.product.price * item.quantity)}
                  </div>
                </div>
              ))}
            </div>

            {/* Payment form */}
            {renderCheckoutForm(
              paymentMethod,
              setPaymentMethod,
              cartTotal,
              cashGiven,
              setCashGiven,
              handleAddCash,
              changeDue,
              fiadoPanel,
              fiadoBlockedReason,
              acceptedPaymentMethods,
              isExactOrSufficientCash,
              handleProcessSale,
              isProcessing,
              cart.length === 0
            )}

          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL: SELECTOR DE CANTIDAD RÁPIDA                           */}
      {/* ============================================================ */}
      {quantityModalProduct && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xs w-full p-5 shadow-2xl space-y-4">
            <div>
              <h4 className="text-sm font-black text-slate-900">
                Cantidad a vender
              </h4>
              <p className="text-xs text-slate-600 mt-0.5 truncate">
                {quantityModalProduct.name}
              </p>
              <p className="text-xs font-bold text-slate-700 mt-1">
                {modalMax === 0 ? 'Agotado: no hay unidades para vender.' : `Hay ${modalMax} en stock.`}
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 py-2">
              <button
                onClick={() => setModalQty(Math.max(1, modalQty - 1))}
                className="w-12 h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center font-black text-lg"
              >
                -
              </button>
              <input
                type="number"
                min="1"
                max={Math.max(1, modalMax)}
                value={modalQty}
                onChange={(e) => setModalQty(Math.min(Math.max(1, modalMax), Math.max(1, parseInt(e.target.value) || 1)))}
                className="w-20 h-12 text-center font-mono font-black text-xl rounded-2xl border-2 border-slate-300 focus:border-emerald-600 outline-none"
              />
              <button
                onClick={() => setModalQty(Math.min(modalMax, modalQty + 1))}
                disabled={modalQty >= modalMax}
                aria-label={modalQty >= modalMax ? 'No quedan más' : 'Uno más'}
                className="w-12 h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center font-black text-lg disabled:text-slate-300"
              >
                +
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={handleConfirmCustomQty}
                disabled={modalMax === 0}
                className="w-full min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl"
              >
                Confirmar
              </button>
              <button
                onClick={() => setQuantityModalProduct(null)}
                className="w-full min-h-[44px] bg-slate-100 text-slate-700 font-bold text-xs rounded-xl"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

/**
 * Subcomponent to render payment method selection, cash change calculator and fiado customer chooser
 */
function renderCheckoutForm(
  paymentMethod: PaymentMethod,
  setPaymentMethod: (m: PaymentMethod) => void,
  cartTotal: number,
  cashGiven: string,
  setCashGiven: (v: string) => void,
  handleAddCash: (a: number) => void,
  changeDue: number,
  fiadoPanel: React.ReactNode,
  fiadoBlockedReason: string | null,
  acceptedMethods: PaymentMethod[],
  isExactOrSufficientCash: boolean,
  handleProcessSale: () => void,
  isProcessing: boolean,
  isCartEmpty: boolean
) {
  return (
    <div className="space-y-4 pt-3 border-t border-slate-100">
      
      {/* Total display */}
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">
          Total a Cobrar
        </span>
        <span className="text-2xl sm:text-3xl font-black text-slate-900 font-mono">
          {formatCurrency(cartTotal)}
        </span>
      </div>

      {/* Payment Method Big Buttons (48px touch minimum) */}
      <div className="space-y-1.5">
        <label className="block text-xs font-bold text-slate-700">
          Forma de Pago:
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { id: 'Efectivo', label: 'Efectivo', icon: Banknote },
            { id: 'Yape', label: 'Yape', icon: Smartphone },
            { id: 'Plin', label: 'Plin', icon: Smartphone },
            { id: 'Fiado', label: 'Fiado', icon: BookMarked }
          ].filter((pm) => acceptedMethods.includes(pm.id as PaymentMethod)).map((pm) => {
            const Icon = pm.icon;
            const isSelected = paymentMethod === pm.id;
            return (
              <button
                key={pm.id}
                type="button"
                onClick={() => setPaymentMethod(pm.id as PaymentMethod)}
                className={`min-h-[48px] p-2.5 rounded-2xl flex flex-col items-center justify-center gap-1 font-bold text-xs transition border-2 ${
                  isSelected
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-black shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon className={`w-4 h-4 ${isSelected ? 'text-emerald-700' : 'text-slate-500'}`} />
                <span>{pm.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* EFECTIVO: Calculadora de Vuelto con billetes y monedas */}
      {paymentMethod === 'Efectivo' && (
        <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">
              Pagó con:
            </span>
            <div className="relative w-32">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">S/</span>
              <input
                type="number"
                step="0.5"
                placeholder={cartTotal.toFixed(2)}
                value={cashGiven}
                onChange={(e) => setCashGiven(e.target.value)}
                className="w-full min-h-[44px] pl-7 pr-2 bg-white text-base font-mono font-black text-right rounded-xl border border-slate-300 focus:border-emerald-600 outline-none"
              />
            </div>
          </div>

          {/* Denominación rápida de billetes peruanos */}
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-500">
              Billetes y monedas comunes:
            </span>
            <div className="grid grid-cols-4 gap-1.5 text-xs font-bold">
              {[10, 20, 50, 100].map((billete) => (
                <button
                  key={billete}
                  type="button"
                  onClick={() => handleAddCash(billete)}
                  className="min-h-[44px] rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 shadow-xs active:scale-95 transition"
                >
                  S/ {billete}
                </button>
              ))}
            </div>
          </div>

          {/* Vuelto display */}
          <div className="pt-1.5 border-t border-slate-200 flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-700">
              Vuelto a entregar:
            </span>
            <span className="text-base font-black text-emerald-700 font-mono">
              {formatCurrency(changeDue)}
            </span>
          </div>
        </div>
      )}

      {/* FIADO: buscador de vecino y confirmación si pasa el tope */}
      {paymentMethod === 'Fiado' && fiadoPanel}

      {/* Botón principal de Confirmar Cobro (con alto contraste AA) */}
      <button
        onClick={handleProcessSale}
        disabled={isCartEmpty || isProcessing || !isExactOrSufficientCash || !!fiadoBlockedReason}
        className={`w-full min-h-[50px] font-black text-sm rounded-2xl shadow-md flex items-center justify-center gap-2 transition active:scale-98 cursor-pointer ${
          isCartEmpty || !isExactOrSufficientCash || fiadoBlockedReason
            ? 'bg-slate-300 text-slate-600 cursor-not-allowed border border-slate-300'
            : 'bg-ambar hover:bg-ambar-hover text-espresso shadow-espresso/20'
        }`}
      >
        <Check className="w-5 h-5" />
        <span>
          {isProcessing 
            ? 'REGISTRANDO...' 
            : paymentMethod === 'Fiado' 
            ? 'ANOTAR EN CUADERNO DE FIADOS' 
            : `COBRAR ${formatCurrency(cartTotal)} (${paymentMethod.toUpperCase()})`}
        </span>
      </button>

      {fiadoBlockedReason && !isCartEmpty && (
        <p className="text-[14px] font-bold text-amber-900 text-center">{fiadoBlockedReason}</p>
      )}

      {/* Deshabilitado por falta de efectivo */}
      {!isExactOrSufficientCash && paymentMethod === 'Efectivo' && (
        <p className="text-xs font-bold text-red-600 text-center">
          El monto pagado debe ser igual o mayor al total ({formatCurrency(cartTotal)}).
        </p>
      )}

    </div>
  );
}
