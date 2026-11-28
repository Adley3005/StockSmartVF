import React from 'react';
import { useBodega } from '../../context/BodegaContext';
import { ProfileEditor } from '../settings/ProfileEditor';
import { PlansPanel } from '../settings/PlansPanel';
import { Settings, Sparkles, X, Check, Store, ShieldCheck, UserCheck } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'settings' | 'plans';
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, initialTab = 'settings' }) => {
  const { shift, cashier, toggleShift, resetToDemoData, profile, storageMode } = useBodega();
  const [activeSubTab, setActiveSubTab] = React.useState<'settings' | 'plans'>(initialTab);
  const [confirmingReset, setConfirmingReset] = React.useState(false);

  const handleConfirmReset = () => {
    resetToDemoData();
    setConfirmingReset(false);
    onClose();
  };

  React.useEffect(() => {
    setActiveSubTab(initialTab);
  }, [initialTab]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 select-none">
      <div className={`bg-white rounded-3xl ${activeSubTab === 'plans' ? 'max-w-5xl' : 'max-w-lg'} w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-4 border border-slate-200`}>
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-bold">
              {activeSubTab === 'plans' ? <Sparkles className="w-5 h-5 text-amber-400" /> : <Settings className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900">
                {activeSubTab === 'plans' ? 'Planes para Bodegas' : 'Ajustes del Negocio'}
              </h3>
              <p className="text-xs text-slate-500">{profile.bodegaName}</p>
            </div>
          </div>

          <button onClick={onClose} aria-label="Cerrar" className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switch */}
        <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
          <button
            onClick={() => setActiveSubTab('settings')}
            className={`flex-1 py-1.5 rounded-lg transition ${
              activeSubTab === 'settings' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Ajustes de Bodega
          </button>
          <button
            onClick={() => setActiveSubTab('plans')}
            className={`flex-1 py-1.5 rounded-lg transition ${
              activeSubTab === 'plans' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Planes & Suscripción
          </button>
        </div>

        {activeSubTab === 'settings' ? (
          <div className="space-y-3 text-xs">
            <ProfileEditor />

            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
              <div>
                <p className="font-bold text-slate-900">Turno</p>
                <p className="text-slate-500 mt-0.5">Atiende: <strong>{cashier}</strong> (Turno {shift})</p>
              </div>

              <button
                onClick={toggleShift}
                className="min-h-[44px] px-4 bg-slate-900 text-white font-bold rounded-xl active:scale-95 transition"
              >
                Alternar
              </button>
            </div>

            <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200 text-emerald-950 space-y-1">
              <p className="font-extrabold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>{storageMode === 'nube' ? 'Guardado en la nube' : 'Guardado en este equipo'}</span>
              </p>
              <p className="text-slate-600 text-xs">
                {storageMode === 'nube'
                  ? 'Tus datos están en tu cuenta y también en este celular: si se va el internet, sigues cobrando y se sincroniza al volver.'
                  : 'Tus datos están solo en este equipo. No necesitas internet para seguir cobrando.'}
              </p>
            </div>

            {/* Restablecer demo: acción destructiva, va al final y pide confirmación */}
            <div className="p-3 bg-red-50 rounded-2xl border border-red-200 space-y-2">
              <div>
                <p className="text-sm font-bold text-slate-900">Restablecer datos de demo</p>
                <p className="text-[13px] text-slate-600 mt-0.5">
                  Borra tus ventas, fiados y cambios de stock, y vuelve a cargar los productos de ejemplo con fechas de hoy.
                </p>
              </div>

              {confirmingReset ? (
                <div className="space-y-2">
                  <p className="text-[13px] font-bold text-red-800">¿Seguro? Esto no se puede deshacer.</p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setConfirmingReset(false)}
                      className="flex-1 min-h-[44px] bg-white border border-slate-300 text-slate-800 font-bold text-sm rounded-xl"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={handleConfirmReset}
                      className="flex-1 min-h-[44px] bg-[#C8372D] text-white font-bold text-sm rounded-xl active:scale-95 transition"
                    >
                      Sí, borrar todo
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmingReset(true)}
                  className="w-full min-h-[44px] bg-white border border-red-300 text-red-800 font-bold text-sm rounded-xl active:scale-95 transition"
                >
                  Restablecer datos de demo
                </button>
              )}
            </div>
          </div>
        ) : (
          <PlansPanel />
        )}

        {/* Footer */}
        <div className="pt-2 border-t border-slate-100 flex justify-end">
          <button
            onClick={onClose}
            className="min-h-[44px] px-5 bg-slate-900 text-white font-black text-xs rounded-xl"
          >
            Listo
          </button>
        </div>

      </div>
    </div>
  );
};
