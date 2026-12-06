import { formatMoney, formatQty, roundMoney } from '../lib/format';
import type { InventoryItem } from '../types';

interface InventoryTableProps {
  items: InventoryItem[];
  pendingOrderQtyByItem: Record<string, number>;
  loading: boolean;
  searchQuery: string;
  onAddItem: () => void;
  onEditItem: (item: InventoryItem) => void;
  onStockOut: (item: InventoryItem) => void;
  onLogReturn: (item: InventoryItem) => void;
  onNewOrder: (item: InventoryItem) => void;
}

export function InventoryTable({
  items,
  pendingOrderQtyByItem,
  loading,
  searchQuery,
  onAddItem,
  onEditItem,
  onStockOut,
  onLogReturn,
  onNewOrder,
}: InventoryTableProps) {
  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="divide-y divide-slate-100">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="px-5 py-3.5 flex items-center justify-between gap-4 animate-pulse">
              <div className="h-4 w-48 bg-slate-100 rounded" />
              <div className="h-4 w-16 bg-slate-100 rounded" />
              <div className="h-4 w-24 bg-slate-100 rounded" />
              <div className="h-4 w-28 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg px-6 py-16 text-center">
        <h3 className="text-base font-semibold text-slate-900">
          {searchQuery ? 'No matching items' : 'Your inventory is empty'}
        </h3>
        <p className="mt-1.5 text-sm text-slate-500 max-w-sm mx-auto">
          {searchQuery
            ? `Nothing matched "${searchQuery}". Try a different item name.`
            : 'Add your first item with current quantity and price per unit to start tracking live stock.'}
        </p>
        {!searchQuery && (
          <button
            type="button"
            onClick={onAddItem}
            className="mt-5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Add first item
          </button>
        )}
      </div>
    );
  }

  const grandTotal = roundMoney(
    items.reduce((sum, item) => sum + roundMoney(item.quantity * item.unitPrice), 0),
  );
  const grandQty = items.reduce((sum, item) => sum + item.quantity, 0);
  const grandOrdered = items.reduce((sum, item) => sum + (pendingOrderQtyByItem[item.id] ?? 0), 0);

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
      <table className="w-full min-w-[760px] text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
            <th className="py-3 px-4">Item</th>
            <th className="py-3 px-4 text-right">In Stock</th>
            <th className="py-3 px-4 text-right">Ordered</th>
            <th className="py-3 px-4 text-right">Price / Unit</th>
            <th className="py-3 px-4 text-right">Total Value</th>
            <th className="py-3 px-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm">
          {items.map((item) => {
            const ordered = pendingOrderQtyByItem[item.id] ?? 0;
            const totalValue = roundMoney(item.quantity * item.unitPrice);
            const isOut = item.quantity === 0;
            const isLow = item.quantity > 0 && item.quantity <= 5;

            return (
              <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                <td className="py-3 px-4">
                  <div className="font-medium text-slate-900">{item.name}</div>
                  <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                    <span>{item.unit}</span>
                    {isOut && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-red-600 font-medium">Out of stock</span>
                      </>
                    )}
                    {isLow && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-700 font-medium">Low stock</span>
                      </>
                    )}
                  </div>
                </td>

                <td className="py-3 px-4 text-right">
                  <span
                    className={`num font-semibold ${
                      isOut
                        ? 'text-red-600'
                        : isLow
                          ? 'text-amber-700'
                          : 'text-slate-900'
                    }`}
                  >
                    {formatQty(item.quantity)}
                  </span>
                  <span className="ml-1 text-xs text-slate-400">{item.unit}</span>
                </td>

                <td className="py-3 px-4 text-right">
                  {ordered > 0 ? (
                    <span className="num text-amber-700 font-medium">
                      +{formatQty(ordered)}
                    </span>
                  ) : (
                    <span className="num text-slate-300">—</span>
                  )}
                </td>

                <td className="py-3 px-4 text-right num text-slate-700">
                  {formatMoney(item.unitPrice)}
                </td>

                <td className="py-3 px-4 text-right num font-medium text-slate-900">
                  {formatMoney(totalValue)}
                </td>

                <td className="py-3 px-4 text-right">
                  <div className="inline-flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      disabled={isOut}
                      onClick={() => onStockOut(item)}
                      className="px-2.5 py-1 text-xs font-medium text-slate-900 bg-slate-100 rounded hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Stock Out
                    </button>
                    <button
                      type="button"
                      onClick={() => onNewOrder(item)}
                      className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Order
                    </button>
                    <button
                      type="button"
                      onClick={() => onLogReturn(item)}
                      className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Return
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditItem(item)}
                      className="px-2 py-1 text-xs font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Edit
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="border-t border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-700">
            <td className="py-2.5 px-4">
              Showing {items.length} {items.length === 1 ? 'item' : 'items'}
            </td>
            <td className="py-2.5 px-4 text-right num text-slate-900">{formatQty(grandQty)}</td>
            <td className="py-2.5 px-4 text-right num text-amber-700">
              {grandOrdered > 0 ? `+${formatQty(grandOrdered)}` : '—'}
            </td>
            <td className="py-2.5 px-4" />
            <td className="py-2.5 px-4 text-right num text-slate-900">{formatMoney(grandTotal)}</td>
            <td className="py-2.5 px-4" />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
