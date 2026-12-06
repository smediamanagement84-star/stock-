import { useState } from 'react';
import { formatMoney, formatQty, formatTimestamp, roundMoney } from '../lib/format';
import type { StockOut } from '../types';

interface StockOutTableProps {
  entries: StockOut[];
  loading: boolean;
  searchQuery: string;
  hasItems: boolean;
  onRecordOut: () => void;
  onAddItemFirst: () => void;
  onDeleteEntry: (entry: StockOut, restoreStock: boolean) => Promise<void>;
}

export function StockOutTable({
  entries,
  loading,
  searchQuery,
  hasItems,
  onRecordOut,
  onAddItemFirst,
  onDeleteEntry,
}: StockOutTableProps) {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleDelete(entry: StockOut, restoreStock: boolean) {
    setBusyId(entry.id);
    try {
      await onDeleteEntry(entry, restoreStock);
    } finally {
      setBusyId(null);
      setConfirmId(null);
    }
  }

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="px-5 py-3.5 flex items-center justify-between gap-4 animate-pulse">
            <div className="h-4 w-44 bg-slate-100 rounded" />
            <div className="h-4 w-16 bg-slate-100 rounded" />
            <div className="h-4 w-24 bg-slate-100 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg px-6 py-16 text-center">
        <h3 className="text-base font-semibold text-slate-900">
          {searchQuery ? 'No matching outgoing records' : 'No stock-out entries yet'}
        </h3>
        <p className="mt-1.5 text-sm text-slate-500 max-w-sm mx-auto">
          {searchQuery
            ? `Nothing matched "${searchQuery}".`
            : hasItems
              ? 'When goods leave your dealership, record them here to deduct the quantity from inventory automatically.'
              : 'Add an inventory item first before recording outgoing stock.'}
        </p>
        {!searchQuery && (
          <button
            type="button"
            onClick={hasItems ? onRecordOut : onAddItemFirst}
            className="mt-5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {hasItems ? 'Record stock out' : 'Add inventory item'}
          </button>
        )}
      </div>
    );
  }

  const totalQty = entries.reduce((sum, e) => sum + e.quantity, 0);
  const totalValue = roundMoney(entries.reduce((sum, e) => sum + e.totalAmount, 0));

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
      <table className="w-full min-w-[760px] text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
            <th className="py-3 px-4">Date</th>
            <th className="py-3 px-4">Item</th>
            <th className="py-3 px-4">Party / Note</th>
            <th className="py-3 px-4 text-right">Qty Out</th>
            <th className="py-3 px-4 text-right">Price / Unit</th>
            <th className="py-3 px-4 text-right">Total</th>
            <th className="py-3 px-4 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm">
          {entries.map((entry) => {
            const isBusy = busyId === entry.id;
            return (
              <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors">
                <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap num">
                  {formatTimestamp(entry.createdAt)}
                </td>
                <td className="py-3 px-4 font-medium text-slate-900">{entry.itemName}</td>
                <td className="py-3 px-4 text-xs text-slate-600 max-w-[220px] truncate">
                  {entry.party || entry.note ? (
                    <>
                      {entry.party && <span className="text-slate-800">{entry.party}</span>}
                      {entry.party && entry.note && <span className="mx-1 text-slate-400">·</span>}
                      {entry.note && <span className="text-slate-500">{entry.note}</span>}
                    </>
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </td>
                <td className="py-3 px-4 text-right">
                  <span className="num font-semibold text-slate-900">
                    -{formatQty(entry.quantity)}
                  </span>
                  <span className="ml-1 text-xs text-slate-400">{entry.unit}</span>
                </td>
                <td className="py-3 px-4 text-right num text-slate-700">
                  {formatMoney(entry.unitPrice)}
                </td>
                <td className="py-3 px-4 text-right num font-medium text-slate-900">
                  {formatMoney(entry.totalAmount)}
                </td>
                <td className="py-3 px-4 text-right">
                  {confirmId === entry.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(entry, true)}
                        className="px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded hover:bg-slate-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        Undo &amp; restore qty
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(entry, false)}
                        className="px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 rounded disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        Log only
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmId(null)}
                        className="px-1.5 py-1 text-xs text-slate-500 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmId(entry.id)}
                      className="px-2 py-1 text-xs font-medium text-slate-500 hover:text-red-600 rounded transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Undo
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="border-t border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-700">
            <td colSpan={3} className="py-2.5 px-4">
              {entries.length} {entries.length === 1 ? 'record' : 'records'}
            </td>
            <td className="py-2.5 px-4 text-right num text-slate-900">-{formatQty(totalQty)}</td>
            <td className="py-2.5 px-4" />
            <td className="py-2.5 px-4 text-right num text-slate-900">{formatMoney(totalValue)}</td>
            <td className="py-2.5 px-4" />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
