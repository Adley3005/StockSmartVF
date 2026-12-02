import React, { useState } from 'react';
import { BodegaProvider, useBodega } from './context/BodegaContext';
import { AuthGate } from './auth/AuthGate';
import { Header } from './components/Header';
import { Navigation } from './components/Navigation';
import { TodayView } from './components/views/TodayView';
import { SellView } from './components/views/SellView';
import { ProductsView } from './components/views/ProductsView';
import { FiadosView } from './components/views/FiadosView';

// Modals
import { SupplierOrderModal } from './components/modals/SupplierOrderModal';
import { StockCountModal } from './components/modals/StockCountModal';
import { ReceiveStockModal } from './components/modals/ReceiveStockModal';
import { FiadoDetailModal } from './components/modals/FiadoDetailModal';
import { WhatsAppReminderModal } from './components/modals/WhatsAppReminderModal';
import { AbonoModal } from './components/modals/AbonoModal';
import { BarcodeScannerModal } from './components/modals/BarcodeScannerModal';
import { DesignTokensModal } from './components/modals/DesignTokensModal';
import { MermaModal } from './components/modals/MermaModal';
import { EditProductModal } from './components/modals/EditProductModal';
import { NewCustomerModal } from './components/modals/NewCustomerModal';
import { SettingsModal } from './components/modals/SettingsModal';
import { NewProductModal } from './components/modals/NewProductModal';
import { QuickStockFixModal } from './components/modals/QuickStockFixModal';

import { Product, CustomerFiado } from './types';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

const BodegaApp: React.FC = () => {
  const { activeTab, toastAlert, clearToast, products, customers } = useBodega();
  // Los modales reciben siempre el dato vigente (si cambió o se borró, no muestran una copia vieja)
  const freshProduct = (p: Product | null) => (p ? products.find((x) => x.id === p.id) ?? null : null);
  const freshCustomer = (c: CustomerFiado | null) => (c ? customers.find((x) => x.id === c.id) ?? null : null);

  // Modals state
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [isStockCountModalOpen, setIsStockCountModalOpen] = useState(false);
  const [isDesignTokensModalOpen, setIsDesignTokensModalOpen] = useState(false);
  const [isScannerModalOpen, setIsScannerModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<'settings' | 'plans'>('settings');
  const [isNewCustomerModalOpen, setIsNewCustomerModalOpen] = useState(false);
  const [isNewProductModalOpen, setIsNewProductModalOpen] = useState(false);
  // "Sí tengo, corregir" desde el aviso del mostrador
  const [stockFix, setStockFix] = useState<{ productId: string; wanted: number } | null>(null);

  // Item specific modals
  const [selectedProductForReceive, setSelectedProductForReceive] = useState<Product | null>(null);
  const [selectedProductForMerma, setSelectedProductForMerma] = useState<Product | null>(null);
  const [selectedProductForEdit, setSelectedProductForEdit] = useState<Product | null>(null);

  const [selectedCustomerForDetail, setSelectedCustomerForDetail] = useState<CustomerFiado | null>(null);
  const [selectedCustomerForAbono, setSelectedCustomerForAbono] = useState<CustomerFiado | null>(null);
  const [selectedCustomerForWhatsApp, setSelectedCustomerForWhatsApp] = useState<CustomerFiado | null>(null);

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans text-slate-800 selection:bg-emerald-500 selection:text-white">
      
      {/* Top Header */}
      <Header
        onOpenDesignTokens={() => setIsDesignTokensModalOpen(true)}
        onOpenSettings={() => { setSettingsInitialTab('settings'); setIsSettingsModalOpen(true); }}
        onOpenPlans={() => { setSettingsInitialTab('plans'); setIsSettingsModalOpen(true); }}
      />

      {/* Navigation Sidebar (Desktop anchored at left edge) + Bottom Nav (Mobile) */}
      <Navigation
        onOpenSupplierModal={() => setIsSupplierModalOpen(true)}
        onOpenStockCount={() => setIsStockCountModalOpen(true)}
        onOpenDesignTokens={() => setIsDesignTokensModalOpen(true)}
      />

      {/* Main Layout Container: Content occupies full remaining width next to left sidebar */}
      <div className="flex-1 flex flex-col w-full md:pl-64 lg:pl-72">
        
        {/* Viewport Content: takes full remaining width, responsive breathing room */}
        <main className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6 lg:p-8 pb-28 md:pb-12 w-full min-w-0">
          <div className="w-full max-w-[1600px] mx-auto">
            {activeTab === 'hoy' && (
              <TodayView
                onOpenSupplierOrder={() => setIsSupplierModalOpen(true)}
                onOpenRetireModal={(prod) => setSelectedProductForMerma(prod)}
                onOpenStockCount={() => setIsStockCountModalOpen(true)}
              />
            )}

            {activeTab === 'vender' && (
              <SellView
                onOpenScanner={() => setIsScannerModalOpen(true)}
              />
            )}

            {activeTab === 'productos' && (
              <ProductsView
                onOpenReceiveStock={(prod) => setSelectedProductForReceive(prod)}
                onOpenStockCount={() => setIsStockCountModalOpen(true)}
                onOpenNewProduct={() => setIsNewProductModalOpen(true)}
                onOpenMermaModal={(prod) => setSelectedProductForMerma(prod)}
                onOpenEditModal={(prod) => setSelectedProductForEdit(prod)}
              />
            )}

            {activeTab === 'fiados' && (
              <FiadosView
                onOpenAbonoModal={(cust) => setSelectedCustomerForAbono(cust)}
                onOpenWhatsAppReminder={(cust) => setSelectedCustomerForWhatsApp(cust)}
                onOpenCustomerDetail={(cust) => setSelectedCustomerForDetail(cust)}
                onOpenNewCustomerModal={() => setIsNewCustomerModalOpen(true)}
              />
            )}
          </div>
        </main>

      </div>

      {/* Non-blocking Accessible Floating Toast Alert */}
      {toastAlert && (
        <div className="fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto md:w-96 z-50 animate-bounce-subtle">
          <div className={`p-3.5 rounded-2xl shadow-2xl flex items-center justify-between gap-2.5 text-xs font-bold border-2 ${
            toastAlert.type === 'success'
              ? 'bg-slate-900 border-emerald-500 text-white'
              : toastAlert.type === 'warning'
              ? 'bg-slate-900 border-amber-400 text-amber-200'
              : toastAlert.type === 'danger'
              ? 'bg-rose-950 border-rose-500 text-rose-100'
              : 'bg-slate-900 border-slate-700 text-slate-100'
          }`}>
            <div className="flex items-center gap-2">
              {toastAlert.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
              {toastAlert.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />}
              {toastAlert.type === 'danger' && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
              {toastAlert.type === 'info' && <Info className="w-4 h-4 text-teal-400 shrink-0" />}
              <span className="leading-snug">{toastAlert.message}</span>
            </div>

            {toastAlert.action && (
              <button
                onClick={() => {
                  const { productId, wanted } = toastAlert.action!;
                  clearToast();
                  setStockFix({ productId, wanted });
                }}
                className="min-h-[44px] px-3 rounded-xl bg-ambar hover:bg-ambar-hover text-espresso text-[14px] font-black shrink-0"
              >
                {toastAlert.action.label}
              </button>
            )}

            <button onClick={clearToast} className="p-1 text-slate-400 hover:text-white shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* MODALS */}
      {isSupplierModalOpen && (
        <SupplierOrderModal
          isOpen={isSupplierModalOpen}
          onClose={() => setIsSupplierModalOpen(false)}
        />
      )}

      {stockFix && (
        <QuickStockFixModal
          key={stockFix.productId}
          productId={stockFix.productId}
          wanted={stockFix.wanted}
          onClose={() => setStockFix(null)}
        />
      )}

      {isStockCountModalOpen && (
        <StockCountModal
          isOpen={isStockCountModalOpen}
          onClose={() => setIsStockCountModalOpen(false)}
        />
      )}

      {isDesignTokensModalOpen && (
        <DesignTokensModal
          isOpen={isDesignTokensModalOpen}
          onClose={() => setIsDesignTokensModalOpen(false)}
        />
      )}

      {/* Se monta solo al abrirse: así la cámara se apaga al cerrar */}
      {isScannerModalOpen && (
        <BarcodeScannerModal isOpen onClose={() => setIsScannerModalOpen(false)} />
      )}

      {isSettingsModalOpen && (
        <SettingsModal
          isOpen={isSettingsModalOpen}
          onClose={() => setIsSettingsModalOpen(false)}
          initialTab={settingsInitialTab}
        />
      )}

      {/* Se monta solo al abrirse para que empiece vacío cada vez */}
      {isNewProductModalOpen && (
        <NewProductModal isOpen onClose={() => setIsNewProductModalOpen(false)} />
      )}

      {isNewCustomerModalOpen && (
        <NewCustomerModal
          isOpen={isNewCustomerModalOpen}
          onClose={() => setIsNewCustomerModalOpen(false)}
        />
      )}

      {selectedProductForReceive && (
        <ReceiveStockModal
          product={freshProduct(selectedProductForReceive)}
          isOpen={!!selectedProductForReceive}
          onClose={() => setSelectedProductForReceive(null)}
        />
      )}

      {selectedProductForMerma && (
        <MermaModal
          product={freshProduct(selectedProductForMerma)}
          isOpen={!!selectedProductForMerma}
          onClose={() => setSelectedProductForMerma(null)}
        />
      )}

      {selectedProductForEdit && (
        <EditProductModal
          product={freshProduct(selectedProductForEdit)}
          isOpen={!!selectedProductForEdit}
          onClose={() => setSelectedProductForEdit(null)}
        />
      )}

      {selectedCustomerForDetail && (
        <FiadoDetailModal
          customerId={selectedCustomerForDetail?.id ?? null}
          isOpen={!!selectedCustomerForDetail}
          onClose={() => setSelectedCustomerForDetail(null)}
          onOpenAbono={(cust) => setSelectedCustomerForAbono(cust)}
          onOpenWhatsApp={(cust) => setSelectedCustomerForWhatsApp(cust)}
        />
      )}

      {selectedCustomerForAbono && (
        <AbonoModal
          customerId={selectedCustomerForAbono?.id ?? null}
          isOpen={!!selectedCustomerForAbono}
          onClose={() => setSelectedCustomerForAbono(null)}
        />
      )}

      {selectedCustomerForWhatsApp && (
        <WhatsAppReminderModal
          customer={freshCustomer(selectedCustomerForWhatsApp)}
          isOpen={!!selectedCustomerForWhatsApp}
          onClose={() => setSelectedCustomerForWhatsApp(null)}
        />
      )}

    </div>
  );
};

export default function App() {
  return (
    <AuthGate>
      {(uid, displayName) => (
        <BodegaProvider uid={uid} ownerHint={displayName}>
          <BodegaApp />
        </BodegaProvider>
      )}
    </AuthGate>
  );
}
