import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { X } from 'lucide-react';
import { formatMoney, formatQty, roundMoney } from '../lib/format';
import { LIMITS } from '../types';
import type { InventoryItem, ModalState } from '../types';

interface ActionModalProps {
  modal: ModalState;
  items: InventoryItem[];
  onClose: () => void;
  onCreateItem: (input: {
    name: string;
    unit: string;
    quantity: number;
    unitPrice: number;
  }) => Promise<void>;
  onUpdateItem: (
    itemId: string,
    input: {
      name: string;
      unit: string;
      quantity: number;
      unitPrice: number;
    },
  ) => Promise<void>;
  onDeleteItem: (item: InventoryItem) => Promise<void>;
  onRecordStockOut: (
    itemId: string,
    input: { quantity: number; unitPrice: number; party: string; note: string },
  ) => Promise<void>;
  onCreateOrder: (
    item: InventoryItem,
    input: { quantity: number; unitPrice: number; supplier: string; note: string },
  ) => Promise<void>;
  onRecordReturn: (
    itemId: string,
    input: {
      quantity: number;
      unitPrice: number;
      party: string;
      reason: string;
      restocked: boolean;
    },
  ) => Promise<void>;
}

const COMMON_UNITS = ['pcs', 'unit', 'box', 'set', 'pair', 'kg', 'ltr', 'pack'];

export function ActionModal({
  modal,
  items,
  onClose,
  onCreateItem,
  onUpdateItem,
  onDeleteItem,
  onRecordStockOut,
  onCreateOrder,
  onRecordReturn,
}: ActionModalProps) {
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [quantity, setQuantity] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [party, setParty] = useState('');
  const [note, setNote] = useState('');
  const [restocked, setRestocked] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    setConfirmDelete(false);
    setSubmitting(false);

    if (modal.type === 'add-item') {
      setName('');
      setUnit('pcs');
      setQuantity('0');
      setUnitPrice('');
    } else if (modal.type === 'edit-item') {
      setName(modal.item.name);
      setUnit(modal.item.unit);
      setQuantity(String(modal.item.quantity));
      setUnitPrice(String(modal.item.unitPrice));
    } else if (
      modal.type === 'stock-out' ||
      modal.type === 'new-order' ||
      modal.type === 'log-return'
    ) {
      const defaultItem =
        (modal.preselectedItemId && items.find((i) => i.id === modal.preselectedItemId)) ||
        (modal.type === 'stock-out' ? items.find((i) => i.quantity > 0) : items[0]) ||
        items[0];
      setSelectedItemId(defaultItem?.id ?? '');
      setUnitPrice(defaultItem ? String(defaultItem.unitPrice) : '');
      setQuantity('1');
      setParty('');
      setNote('');
      setRestocked(true);
    }
  }, [modal, items]);

  useEffect(() => {
    if (modal.type === 'closed') return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !submitting) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal.type, submitting, onClose]);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) ?? null,
    [items, selectedItemId],
  );

  if (modal.type === 'closed') return null;

  const trimmedQty = quantity.trim();
  const isStrictInt = /^\d+$/.test(trimmedQty);
  const parsedQty = isStrictInt ? Number(trimmedQty) : Number.NaN;
  const parsedPrice = Number.parseFloat(unitPrice);
  const validQty = Number.isInteger(parsedQty) ? parsedQty : 0;
  const validPrice = Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0;
  const computedTotal = roundMoney(Math.max(0, validQty) * validPrice);

  function handleItemSelectionChange(nextId: string) {
    setSelectedItemId(nextId);
    const nextItem = items.find((i) => i.id === nextId);
    if (nextItem) {
      setUnitPrice(String(nextItem.unitPrice));
    }
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    try {
      setSubmitting(true);

      if (modal.type === 'add-item' || modal.type === 'edit-item') {
        const trimmedName = name.trim();
        if (!trimmedName) {
          setError('Please enter an item name.');
          return;
        }
        if (!Number.isInteger(parsedQty) || parsedQty < 0 || parsedQty > LIMITS.QTY_MAX) {
          setError('Stock quantity must be a whole number (0 or more).');
          return;
        }
        if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > LIMITS.PRICE_MAX) {
          setError('Please enter a valid price per unit.');
          return;
        }
        const payload = {
          name: trimmedName,
          unit: unit.trim() || 'pcs',
          quantity: parsedQty,
          unitPrice: roundMoney(parsedPrice),
        };
        if (modal.type === 'add-item') {
          await onCreateItem(payload);
        } else {
          await onUpdateItem(modal.item.id, payload);
        }
        onClose();
        return;
      }

      if (!selectedItem) {
        setError('Please select an inventory item.');
        return;
      }
      if (!Number.isInteger(parsedQty) || parsedQty <= 0 || parsedQty > LIMITS.QTY_MAX) {
        setError('Quantity must be a whole number greater than 0.');
        return;
      }
      if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > LIMITS.PRICE_MAX) {
        setError('Please enter a valid price per unit.');
        return;
      }

      if (modal.type === 'stock-out') {
        if (parsedQty > selectedItem.quantity) {
          setError(
            `Only ${formatQty(selectedItem.quantity)} ${selectedItem.unit} available in stock.`,
          );
          return;
        }
        await onRecordStockOut(selectedItem.id, {
          quantity: parsedQty,
          unitPrice: parsedPrice,
          party: party.trim(),
          note: note.trim(),
        });
      } else if (modal.type === 'new-order') {
        await onCreateOrder(selectedItem, {
          quantity: parsedQty,
          unitPrice: parsedPrice,
          supplier: party.trim(),
          note: note.trim(),
        });
      } else if (modal.type === 'log-return') {
        await onRecordReturn(selectedItem.id, {
          quantity: parsedQty,
          unitPrice: parsedPrice,
          party: party.trim(),
          reason: note.trim(),
          restocked,
        });
      }

      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (modal.type !== 'edit-item') return;
    setError(null);
    setSubmitting(true);
    try {
      await onDeleteItem(modal.item);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete item.');
    } finally {
      setSubmitting(false);
    }
  }

  const titleMap: Record<Exclude<ModalState['type'], 'closed'>, string> = {
    'add-item': 'Add inventory item',
    'edit-item': 'Edit inventory item',
    'stock-out': 'Record stock out',
    'new-order': 'New stock order',
    'log-return': 'Log returned stock',
  };

  const submitLabelMap: Record<Exclude<ModalState['type'], 'closed'>, string> = {
    'add-item': 'Save item',
    'edit-item': 'Save changes',
    'stock-out': 'Deduct from stock',
    'new-order': 'Save order',
    'log-return': restocked ? 'Log & restock' : 'Log as damaged',
  };

  const isItemForm = modal.type === 'add-item' || modal.type === 'edit-item';
  const remainingAfterOut =
    modal.type === 'stock-out' && selectedItem ? selectedItem.quantity - validQty : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h2 id="modal-title" className="text-base font-semibold text-slate-900">
            {titleMap[modal.type]}
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {isItemForm ? (
            <>
              <div>
                <label htmlFor="item-name" className="block text-xs font-medium text-slate-700">
                  Item name
                </label>
                <input
                  id="item-name"
                  type="text"
                  required
                  autoFocus
                  maxLength={LIMITS.NAME_MAX}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Honda Engine Oil 1L"
                  className="mt-1 w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="item-unit" className="block text-xs font-medium text-slate-700">
                  Unit
                </label>
                <select
                  id="item-unit"
                  value={COMMON_UNITS.includes(unit) ? unit : 'pcs'}
                  onChange={(e) => setUnit(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
                >
                  {COMMON_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="item-qty" className="block text-xs font-medium text-slate-700">
                    {modal.type === 'add-item' ? 'Opening stock' : 'Current stock'}
                  </label>
                  <input
                    id="item-qty"
                    type="number"
                    required
                    min={0}
                    max={LIMITS.QTY_MAX}
                    step={1}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm text-slate-900 num bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="item-price" className="block text-xs font-medium text-slate-700">
                    Price per unit (Rs.)
                  </label>
                  <input
                    id="item-price"
                    type="number"
                    required
                    min={0}
                    max={LIMITS.PRICE_MAX}
                    step="0.01"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    placeholder="0"
                    className="mt-1 w-full px-3 py-2 text-sm text-slate-900 num bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <label htmlFor="tx-item" className="block text-xs font-medium text-slate-700">
                  Item
                </label>
                <select
                  id="tx-item"
                  required
                  value={selectedItemId}
                  onChange={(e) => handleItemSelectionChange(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
                >
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({formatQty(item.quantity)} {item.unit} in stock)
                    </option>
                  ))}
                </select>
                {selectedItem && modal.type === 'stock-out' && (
                  <p className="mt-1 text-xs text-slate-500">
                    Available:{' '}
                    <span className="num font-medium text-slate-800">
                      {formatQty(selectedItem.quantity)} {selectedItem.unit}
                    </span>
                    {remainingAfterOut !== null && validQty > 0 && (
                      <>
                        {' · '}
                        {remainingAfterOut >= 0 ? (
                          <span>
                            After dispatch:{' '}
                            <span className="num font-medium text-slate-800">
                              {formatQty(remainingAfterOut)} {selectedItem.unit}
                            </span>
                          </span>
                        ) : (
                          <span className="text-red-600 font-medium">Exceeds available stock</span>
                        )}
                      </>
                    )}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tx-qty" className="block text-xs font-medium text-slate-700">
                    Quantity {selectedItem ? `(${selectedItem.unit})` : ''}
                  </label>
                  <input
                    id="tx-qty"
                    type="number"
                    required
                    autoFocus
                    min={1}
                    max={
                      modal.type === 'stock-out' && selectedItem
                        ? Math.max(1, selectedItem.quantity)
                        : LIMITS.QTY_MAX
                    }
                    step={1}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm text-slate-900 num bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="tx-price" className="block text-xs font-medium text-slate-700">
                    Price per unit (Rs.)
                  </label>
                  <input
                    id="tx-price"
                    type="number"
                    required
                    min={0}
                    max={LIMITS.PRICE_MAX}
                    step="0.01"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm text-slate-900 num bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="tx-party" className="block text-xs font-medium text-slate-700">
                  {modal.type === 'new-order' ? 'Supplier' : 'Buyer / Party'}{' '}
                  <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  id="tx-party"
                  type="text"
                  maxLength={LIMITS.PARTY_MAX}
                  value={party}
                  onChange={(e) => setParty(e.target.value)}
                  placeholder={
                    modal.type === 'new-order' ? 'e.g. Valley Distributors' : 'e.g. Pokhara Auto'
                  }
                  className="mt-1 w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="tx-note" className="block text-xs font-medium text-slate-700">
                  {modal.type === 'log-return' ? 'Return reason' : 'Note'}{' '}
                  <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  id="tx-note"
                  type="text"
                  maxLength={LIMITS.NOTE_MAX}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    modal.type === 'log-return'
                      ? 'e.g. Unsold stock, wrong size, damaged box'
                      : 'e.g. Bill #1042'
                  }
                  className="mt-1 w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
                />
              </div>

              {modal.type === 'log-return' && (
                <fieldset>
                  <legend className="block text-xs font-medium text-slate-700 mb-1.5">
                    Stock handling
                  </legend>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRestocked(true)}
                      className={`px-3 py-2 text-left rounded-md border text-xs transition-colors cursor-pointer ${
                        restocked
                          ? 'border-slate-900 bg-slate-50 text-slate-900 font-medium'
                          : 'border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <div>Restock item</div>
                      <div className="text-[11px] font-normal text-slate-500 mt-0.5">
                        Adds qty back to stock
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRestocked(false)}
                      className={`px-3 py-2 text-left rounded-md border text-xs transition-colors cursor-pointer ${
                        !restocked
                          ? 'border-slate-900 bg-slate-50 text-slate-900 font-medium'
                          : 'border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <div>Mark damaged</div>
                      <div className="text-[11px] font-normal text-slate-500 mt-0.5">
                        Log only, no restock
                      </div>
                    </button>
                  </div>
                </fieldset>
              )}
            </>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
            <span>Calculated total</span>
            <span className="num text-sm font-semibold text-slate-900">
              {formatMoney(computedTotal)}
            </span>
          </div>

          {error && (
            <p className="text-xs text-red-600 font-medium" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            {modal.type === 'edit-item' ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleConfirmDelete}
                    className="px-3 py-2 text-xs font-medium text-white bg-red-600 rounded-md hover:bg-red-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setConfirmDelete(false)}
                    className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmDelete(true)}
                  className="text-xs font-medium text-red-600 hover:text-red-700 cursor-pointer whitespace-nowrap"
                >
                  Delete item
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="px-3.5 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                {submitting ? 'Saving...' : submitLabelMap[modal.type]}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
