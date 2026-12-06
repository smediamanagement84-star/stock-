import { useState } from 'react';
import { formatMoney, formatQty, formatTimestamp, roundMoney } from '../lib/format';
import type { StockReturn } from '../types';

interface ReturnsTableProps {
  entries: StockReturn[];
  loading: boolean;
  searchQuery: string;
  hasItems: boolean;
  onLogReturn: () => void;
  onAddItemFirst: () => void;
  onDeleteReturn: (entry: StockReturn, reverseRestock: boolean) => Promise<void>;
}

export function ReturnsTable({
  entries,
  loading,
  searchQuery,
  hasItems,
  onLogReturn,
  onAddItemFirst,
  onDeleteReturn,
}: ReturnsTableProps) {
  const [filter, setFilter] = useState<'all' | 'restocked' | 'damaged'>('all');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const visible = entries.filter((e) => {
    if (filter === 'restocked') return e.restocked;
    if (filter === 'damaged') return !e.restocked;
    return true;
  });

  const restockedCount = entries.filter((e) => e.restocked).length;
  const damagedCount = entries.length - restockedCount;

  async function handleDelete(entry: StockReturn, reverseRestock: boolean) {
    setBusyId(entry.id);
    try {
      await onDeleteReturn(entry, reverseRestock);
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

  return (
    <div className="space-y-3">
      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
        {(
          [
            { key: 'all', label: `All (${entries.length})` },
            { key: 'restocked', label: `Restocked (${restockedCount})` },
            { key: 'damaged', label: `Damaged (${damagedCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              filter === tab.key
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg px-6 py-16 text-center">
          <h3 className="text-base font-semibold text-slate-900">
            {searchQuery
              ? 'No matching returns'
              : filter === 'all'
                ? 'No returns logged yet'
                : `No ${filter} returns`}
          </h3>
          <p className="mt-1.5 text-sm text-slate-500 max-w-sm mx-auto">
            {searchQuery
              ? `Nothing matched "${searchQuery}".`
              : hasItems
                ? 'Record returned items here. Choose Restock to automatically add good units back to inventory.'
                : 'Add an inventory item first before logging returns.'}
          </p>
          {!searchQuery && filter === 'all' && (
            <button
              type="button"
              onClick={hasItems ? onLogReturn : onAddItemFirst}
              className="mt-5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {hasItems ? 'Log return' : 'Add inventory item'}
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full min-w-[780px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4">Party / Reason</th>
                <th className="py-3 px-4 text-right">Qty</th>
                <th className="py-3 px-4 text-right">Value</th>
                <th className="py-3 px-4">Handling</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {visible.map((entry) => {
                const isBusy = busyId === entry.id;
                return (
                  <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap num">
                      {formatTimestamp(entry.createdAt)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">{entry.itemName}</td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-[230px] truncate">
                      {entry.party || entry.reason ? (
                        <>
                          {entry.party && <span className="text-slate-800">{entry.party}</span>}
                          {entry.party && entry.reason && (
                            <span className="mx-1 text-slate-400">·</span>
                          )}
                          {entry.reason && <span className="text-slate-500">{entry.reason}</span>}
                        </>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span className="num font-semibold text-slate-900">
                        {entry.restocked ? '+' : ''}
                        {formatQty(entry.quantity)}
                      </span>
                      <span className="ml-1 text-xs text-slate-400">{entry.unit}</span>
                    </td>
                    <td className="py-3 px-4 text-right num text-slate-700">
                      {formatMoney(entry.totalAmount)}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      {entry.restocked ? (
                        <span className="font-medium text-emerald-700">Restocked</span>
                      ) : (
                        <span className="font-medium text-red-600">Damaged</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {confirmId === entry.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          {entry.restocked ? (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDelete(entry, true)}
                                className="px-2 py-1 text-xs font-medium text-white bg-slate-900 rounded hover:bg-slate-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                              >
                                Remove &amp; deduct qty
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDelete(entry, false)}
                                className="px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 rounded disabled:opacity-50 cursor-pointer whitespace-nowrap"
                              >
                                Log only
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDelete(entry, false)}
                              className="px-2 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                            >
                              Delete
                            </button>
                          )}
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
                          Remove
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
                  {visible.length} {visible.length === 1 ? 'return' : 'returns'}
                </td>
                <td className="py-2.5 px-4 text-right num text-slate-900">
                  {formatQty(visible.reduce((s, r) => s + r.quantity, 0))}
                </td>
                <td className="py-2.5 px-4 text-right num text-slate-900">
                  {formatMoney(roundMoney(visible.reduce((s, r) => s + r.totalAmount, 0)))}
                </td>
                <td colSpan={2} className="py-2.5 px-4" />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
