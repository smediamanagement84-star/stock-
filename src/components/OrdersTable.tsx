import { useState } from 'react';
import { formatMoney, formatQty, formatTimestamp, roundMoney } from '../lib/format';
import type { StockOrder } from '../types';

interface OrdersTableProps {
  orders: StockOrder[];
  existingItemIds: Set<string>;
  loading: boolean;
  searchQuery: string;
  hasItems: boolean;
  onNewOrder: () => void;
  onAddItemFirst: () => void;
  onMarkReceived: (order: StockOrder) => Promise<void>;
  onDeleteOrder: (order: StockOrder) => Promise<void>;
}

export function OrdersTable({
  orders,
  existingItemIds,
  loading,
  searchQuery,
  hasItems,
  onNewOrder,
  onAddItemFirst,
  onMarkReceived,
  onDeleteOrder,
}: OrdersTableProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'received'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const visible = orders.filter((o) =>
    statusFilter === 'all' ? true : o.status === statusFilter,
  );

  const pendingCount = orders.filter((o) => o.status === 'pending').length;
  const receivedCount = orders.filter((o) => o.status === 'received').length;

  async function handleReceive(order: StockOrder) {
    setBusyId(order.id);
    try {
      await onMarkReceived(order);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(order: StockOrder) {
    setBusyId(order.id);
    try {
      await onDeleteOrder(order);
    } finally {
      setBusyId(null);
      setConfirmDeleteId(null);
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
            { key: 'all', label: `All (${orders.length})` },
            { key: 'pending', label: `Pending (${pendingCount})` },
            { key: 'received', label: `Received (${receivedCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              statusFilter === tab.key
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
              ? 'No matching orders'
              : statusFilter === 'all'
                ? 'No orders recorded yet'
                : `No ${statusFilter} orders`}
          </h3>
          <p className="mt-1.5 text-sm text-slate-500 max-w-sm mx-auto">
            {searchQuery
              ? `Nothing matched "${searchQuery}".`
              : hasItems
                ? 'Log an order here to track incoming stock. Marking it received adds it to inventory automatically.'
                : 'Add an inventory item first before placing a stock order.'}
          </p>
          {!searchQuery && statusFilter === 'all' && (
            <button
              type="button"
              onClick={hasItems ? onNewOrder : onAddItemFirst}
              className="mt-5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {hasItems ? 'Log first order' : 'Add inventory item'}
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
                <th className="py-3 px-4">Supplier / Note</th>
                <th className="py-3 px-4 text-right">Qty Ordered</th>
                <th className="py-3 px-4 text-right">Price / Unit</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {visible.map((order) => {
                const isPending = order.status === 'pending';
                const itemExists = existingItemIds.has(order.itemId);
                const isBusy = busyId === order.id;

                return (
                  <tr key={order.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap num">
                      {formatTimestamp(order.createdAt)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {order.itemName}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-[200px] truncate">
                      {order.supplier || order.note ? (
                        <>
                          {order.supplier && <span className="text-slate-800">{order.supplier}</span>}
                          {order.supplier && order.note && <span className="mx-1 text-slate-400">·</span>}
                          {order.note && <span className="text-slate-500">{order.note}</span>}
                        </>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span className="num font-semibold text-slate-900">
                        {formatQty(order.quantity)}
                      </span>
                      <span className="ml-1 text-xs text-slate-400">{order.unit}</span>
                    </td>
                    <td className="py-3 px-4 text-right num text-slate-700">
                      {formatMoney(order.unitPrice)}
                    </td>
                    <td className="py-3 px-4 text-right num font-medium text-slate-900">
                      {formatMoney(order.totalAmount)}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      {isPending ? (
                        <span className="font-medium text-amber-700">Pending</span>
                      ) : (
                        <span className="font-medium text-emerald-700">Received</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {confirmDeleteId === order.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(order)}
                            className="px-2 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          {isPending && (
                            <button
                              type="button"
                              disabled={isBusy || !itemExists}
                              title={!itemExists ? 'Linked item was deleted from inventory' : undefined}
                              onClick={() => handleReceive(order)}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-slate-900 rounded hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            >
                              {isBusy ? 'Saving...' : 'Mark received'}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(order.id)}
                            className="px-2 py-1 text-xs font-medium text-slate-500 hover:text-red-600 rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-700">
                <td colSpan={3} className="py-2.5 px-4">
                  {visible.length} {visible.length === 1 ? 'order' : 'orders'}
                </td>
                <td className="py-2.5 px-4 text-right num text-slate-900">
                  {formatQty(visible.reduce((s, o) => s + o.quantity, 0))}
                </td>
                <td className="py-2.5 px-4" />
                <td className="py-2.5 px-4 text-right num text-slate-900">
                  {formatMoney(roundMoney(visible.reduce((s, o) => s + o.totalAmount, 0)))}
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
