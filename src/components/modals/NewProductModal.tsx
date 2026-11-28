import React, { useEffect, useState } from 'react';
import { useBodega } from '../../context/BodegaContext';
import { ProductCategory, UnitOfMeasure } from '../../types';
import { PackagePlus, X, Check } from 'lucide-react';
import { getTodayISO } from '../../utils/helpers';

interface NewProductModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORIES: ProductCategory[] = ['Abarrotes', 'Lácteos', 'Bebidas', 'Snacks', 'Limpieza'];
const UNITS: UnitOfMeasure[] = ['bolsa', 'lata', 'botella', 'paquete', 'kg'];

const inputClass =
  'w-full min-h-[48px] px-3 text-base border-2 border-slate-300 rounded-xl focus:border-emerald-600 outline-none bg-white';
const labelClass = 'block text-[15px] font-bold text-slate-800 mb-1';

/** Chips grandes para elegir una opción sin abrir un desplegable. */
function ChoiceChips<T extends string>({
  options,
  value,
  onChange,
  name
}: {
  options: T[];
  value: T;
  onChange: (v: T) => void;
  name: string;
}) {
  return (
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const selected = opt === value;
        return (
          <button
            key={opt}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(opt)}
            className={`min-h-[44px] px-3.5 rounded-xl text-[15px] font-bold border-2 transition ${
              selected
                ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            {opt}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Crear un producto nuevo. Pide lo justo: nombre, tipo, unidad y precio.
 * Si entra con stock, exige vencimiento para crear su primer lote.
 */
export const NewProductModal: React.FC<NewProductModalProps> = ({ isOpen, onClose }) => {
  const { addProduct } = useBodega();

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Abarrotes');
  const [unit, setUnit] = useState<UnitOfMeasure>('bolsa');
  const [price, setPrice] = useState('');
  const [cost, setCost] = useState('');
  const [initialStock, setInitialStock] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [minStock, setMinStock] = useState('5');
  const [barcode, setBarcode] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const stockNumber = parseInt(initialStock, 10) || 0;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const result = addProduct({
      name,
      category,
      unit,
      price: parseFloat(price) || 0,
      cost: parseFloat(cost) || 0,
      minStock: Math.max(0, parseInt(minStock, 10) || 0),
      barcode,
      initialStock: Math.max(0, stockNumber),
      expiryDate
    });
    if (result.ok) {
      onClose();
    } else {
      setError(result.error ?? 'No se pudo guardar.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSave}
        className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl max-h-[92vh] overflow-y-auto p-5 shadow-2xl space-y-4"
        aria-labelledby="nuevo-producto-titulo"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center" aria-hidden="true">
              <PackagePlus className="w-6 h-6" />
            </span>
            <h3 id="nuevo-producto-titulo" className="text-lg font-black text-slate-900">
              Nuevo producto
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div>
          <label htmlFor="np-nombre" className={labelClass}>Nombre</label>
          <input
            id="np-nombre"
            value={name}
            onChange={(e) => { setName(e.target.value); setError(null); }}
            placeholder="Ej.: Fideos Don Vittorio 500g"
            className={inputClass}
            autoFocus
          />
        </div>

        <div>
          <span className={labelClass}>¿Qué tipo de producto es?</span>
          <ChoiceChips<ProductCategory> name="Tipo de producto" options={CATEGORIES} value={category} onChange={setCategory} />
        </div>

        <div>
          <span className={labelClass}>Se vende por</span>
          <ChoiceChips<UnitOfMeasure> name="Unidad" options={UNITS} value={unit} onChange={setUnit} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="np-precio" className={labelClass}>Precio (S/)</label>
            <input
              id="np-precio"
              type="number"
              inputMode="decimal"
              step="0.10"
              min="0"
              value={price}
              onChange={(e) => { setPrice(e.target.value); setError(null); }}
              placeholder="0.00"
              className={`${inputClass} font-mono`}
            />
          </div>
          <div>
            <label htmlFor="np-costo" className={labelClass}>Te cuesta (S/)</label>
            <input
              id="np-costo"
              type="number"
              inputMode="decimal"
              step="0.10"
              min="0"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              placeholder="Opcional"
              className={`${inputClass} font-mono`}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="np-stock" className={labelClass}>¿Cuántos tienes?</label>
            <input
              id="np-stock"
              type="number"
              inputMode="numeric"
              min="0"
              value={initialStock}
              onChange={(e) => { setInitialStock(e.target.value); setError(null); }}
              placeholder="0"
              className={`${inputClass} font-mono`}
            />
          </div>
          <div>
            <label htmlFor="np-minimo" className={labelClass}>Avisar cuando queden</label>
            <input
              id="np-minimo"
              type="number"
              inputMode="numeric"
              min="0"
              value={minStock}
              onChange={(e) => setMinStock(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </div>
        </div>

        {stockNumber > 0 && (
          <div>
            <label htmlFor="np-vence" className={labelClass}>¿Cuándo vence?</label>
            <input
              id="np-vence"
              type="date"
              min={getTodayISO()}
              value={expiryDate}
              onChange={(e) => { setExpiryDate(e.target.value); setError(null); }}
              className={inputClass}
            />
          </div>
        )}

        <div>
          <label htmlFor="np-codigo" className={labelClass}>Código de barras</label>
          <input
            id="np-codigo"
            inputMode="numeric"
            value={barcode}
            onChange={(e) => { setBarcode(e.target.value); setError(null); }}
            placeholder="Opcional"
            className={`${inputClass} font-mono`}
          />
        </div>

        {error && (
          <p role="alert" className="p-3 rounded-xl bg-red-50 border-2 border-red-300 text-[15px] font-bold text-red-900">
            {error}
          </p>
        )}

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[52px] rounded-2xl bg-slate-100 text-slate-800 text-base font-bold"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="min-h-[52px] rounded-2xl bg-ambar hover:bg-ambar-hover text-espresso text-base font-black flex items-center justify-center gap-2"
          >
            <Check className="w-5 h-5" aria-hidden="true" />
            Guardar
          </button>
        </div>
      </form>
    </div>
  );
};
