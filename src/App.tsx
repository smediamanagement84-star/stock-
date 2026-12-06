import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  ArrowUpRight,
  LogOut,
  Package,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { formatMoney, formatQty, roundMoney, timestampMillis } from './lib/format';
import {
  createInventoryItem,
  createStockOrder,
  deleteInventoryItem,
  deleteStockOrder,
  deleteStockOut,
  deleteStockReturn,
  markOrderReceived,
  recordStockOut,
  recordStockReturn,
  updateInventoryItem,
} from './lib/stockService';
import { ActionModal } from './components/ActionModal';
import { AuthScreen } from './components/AuthScreen';
import { InventoryTable } from './components/InventoryTable';
import { OrdersTable } from './components/OrdersTable';
import { ReturnsTable } from './components/ReturnsTable';
import { StockOutTable } from './components/StockOutTable';
import type {
  InventoryItem,
  ModalState,
  NavTab,
  StockOrder,
  StockOut,
  StockReturn,
  ToastMessage,
} from './types';

const QUERY_LIMIT = 200;

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('inventory');
  const [searchQuery, setSearchQuery] = useState('');
  const [modal, setModal] = useState<ModalState>({ type: 'closed' });

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [orders, setOrders] = useState<StockOrder[]>([]);
  const [stockOuts, setStockOuts] = useState<StockOut[]>([]);
  const [returns, setReturns] = useState<StockReturn[]>([]);

  const [loadingItems, setLoadingItems] = useState(true);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [loadingOuts, setLoadingOuts] = useState(true);
  const [loadingReturns, setLoadingReturns] = useState(true);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), text, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) {
      setItems([]);
      setOrders([]);
      setStockOuts([]);
      setReturns([]);
      setLoadingItems(false);
      setLoadingOrders(false);
      setLoadingOuts(false);
      setLoadingReturns(false);
      return;
    }

    setLoadingItems(true);
    setLoadingOrders(true);
    setLoadingOuts(true);
    setLoadingReturns(true);

    const invQuery = query(
      collection(db, 'inventory'),
      where('ownerId', '==', uid),
      limit(QUERY_LIMIT),
    );
    const ordQuery = query(
      collection(db, 'orders'),
      where('ownerId', '==', uid),
      limit(QUERY_LIMIT),
    );
    const outQuery = query(
      collection(db, 'stock_outs'),
      where('ownerId', '==', uid),
      limit(QUERY_LIMIT),
    );
    const retQuery = query(
      collection(db, 'returns'),
      where('ownerId', '==', uid),
      limit(QUERY_LIMIT),
    );

    const unsubInv = onSnapshot(
      invQuery,
      (snap) => {
        const list: InventoryItem[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<InventoryItem, 'id'>),
        }));
        list.sort((a, b) => a.name.localeCompare(b.name));
        setItems(list);
        setLoadingItems(false);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'inventory');
        } catch (err) {
          setFatalError(err as Error);
        }
      },
    );

    const unsubOrd = onSnapshot(
      ordQuery,
      (snap) => {
        const list: StockOrder[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StockOrder, 'id'>),
        }));
        list.sort((a, b) => timestampMillis(b.createdAt) - timestampMillis(a.createdAt));
        setOrders(list);
        setLoadingOrders(false);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'orders');
        } catch (err) {
          setFatalError(err as Error);
        }
      },
    );

    const unsubOut = onSnapshot(
      outQuery,
      (snap) => {
        const list: StockOut[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StockOut, 'id'>),
        }));
        list.sort((a, b) => timestampMillis(b.createdAt) - timestampMillis(a.createdAt));
        setStockOuts(list);
        setLoadingOuts(false);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'stock_outs');
        } catch (err) {
          setFatalError(err as Error);
        }
      },
    );

    const unsubRet = onSnapshot(
      retQuery,
      (snap) => {
        const list: StockReturn[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StockReturn, 'id'>),
        }));
        list.sort((a, b) => timestampMillis(b.createdAt) - timestampMillis(a.createdAt));
        setReturns(list);
        setLoadingReturns(false);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'returns');
        } catch (err) {
          setFatalError(err as Error);
        }
      },
    );

    return () => {
      unsubInv();
      unsubOrd();
      unsubOut();
      unsubRet();
    };
  }, [authReady, uid]);

  if (fatalError) {
    throw fatalError;
  }

  const existingItemIds = useMemo(() => new Set(items.map((i) => i.id)), [items]);

  const pendingOrderQtyByItem = useMemo(() => {
    const map: Record<string, number> = {};
    for (const order of orders) {
      if (order.status === 'pending') {
        map[order.itemId] = (map[order.itemId] ?? 0) + order.quantity;
      }
    }
    return map;
  }, [orders]);

  const summary = useMemo(() => {
    const totalUnits = items.reduce((s, i) => s + i.quantity, 0);
    const totalValue = roundMoney(
      items.reduce((s, i) => s + roundMoney(i.quantity * i.unitPrice), 0),
    );
    const pendingOrderUnits = orders
      .filter((o) => o.status === 'pending')
      .reduce((s, o) => s + o.quantity, 0);
    const pendingOrderCount = orders.filter((o) => o.status === 'pending').length;
    const totalOutUnits = stockOuts.reduce((s, e) => s + e.quantity, 0);
    const totalReturnedUnits = returns.reduce((s, r) => s + r.quantity, 0);
    const restockedReturnedUnits = returns
      .filter((r) => r.restocked)
      .reduce((s, r) => s + r.quantity, 0);
    const damagedReturnedUnits = totalReturnedUnits - restockedReturnedUnits;

    return {
      totalItems: items.length,
      totalUnits,
      totalValue,
      pendingOrderUnits,
      pendingOrderCount,
      totalOutUnits,
      totalReturnedUnits,
      restockedReturnedUnits,
      damagedReturnedUnits,
    };
  }, [items, orders, stockOuts, returns]);

  const q = searchQuery.trim().toLowerCase();

  const filteredItems = useMemo(() => {
    if (!q) return items;
    return items.filter((i) => i.name.toLowerCase().includes(q));
  }, [items, q]);

  const filteredOrders = useMemo(() => {
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.itemName.toLowerCase().includes(q) ||
        o.supplier.toLowerCase().includes(q) ||
        o.note.toLowerCase().includes(q),
    );
  }, [orders, q]);

  const filteredOuts = useMemo(() => {
    if (!q) return stockOuts;
    return stockOuts.filter(
      (e) =>
        e.itemName.toLowerCase().includes(q) ||
        e.party.toLowerCase().includes(q) ||
        e.note.toLowerCase().includes(q),
    );
  }, [stockOuts, q]);

  const filteredReturns = useMemo(() => {
    if (!q) return returns;
    return returns.filter(
      (r) =>
        r.itemName.toLowerCase().includes(q) ||
        r.party.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q),
    );
  }, [returns, q]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <span className="text-sm text-slate-500">Loading StockBook...</span>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const navItems: { id: NavTab; label: string; count: number; icon: typeof Package }[] = [
    { id: 'inventory', label: 'Inventory', count: items.length, icon: Package },
    { id: 'orders', label: 'Orders', count: summary.pendingOrderCount, icon: ShoppingBag },
    { id: 'stock-out', label: 'Stock Out', count: stockOuts.length, icon: ArrowUpRight },
    { id: 'returns', label: 'Returns', count: returns.length, icon: RotateCcw },
  ];

  const primaryAction = (() => {
    if (activeTab === 'inventory') {
      return {
        label: 'Add item',
        disabled: false,
        onClick: () => setModal({ type: 'add-item' }),
      };
    }
    if (activeTab === 'orders') {
      return {
        label: 'New order',
        disabled: items.length === 0,
        onClick: () => setModal({ type: 'new-order' }),
      };
    }
    if (activeTab === 'stock-out') {
      return {
        label: 'Record out',
        disabled: items.length === 0,
        onClick: () => setModal({ type: 'stock-out' }),
      };
    }
    return {
      label: 'Log return',
      disabled: items.length === 0,
      onClick: () => setModal({ type: 'log-return' }),
    };
  })();

  const sectionLabelMap: Record<NavTab, string> = {
    inventory: 'Inventory',
    orders: 'Orders',
    'stock-out': 'Stock Out',
    returns: 'Returns',
  };

  const searchPlaceholderMap: Record<NavTab, string> = {
    inventory: 'Search item name...',
    orders: 'Search item, supplier, or note...',
    'stock-out': 'Search item, buyer, or note...',
    returns: 'Search item, party, or reason...',
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="h-14 px-5 flex items-center border-b border-slate-200">
          <span className="text-base font-bold tracking-tight text-slate-900 font-[var(--font-display)] whitespace-nowrap">
            StockBook
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Main navigation">
          {navItems.map((nav) => {
            const Icon = nav.icon;
            const active = activeTab === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => {
                  setActiveTab(nav.id);
                  setSearchQuery('');
                }}
                className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white font-medium'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{nav.label}</span>
                </span>
                <span
                  className={`num text-xs ${active ? 'text-slate-300' : 'text-slate-400'}`}
                >
                  {nav.count}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200">
          <div className="px-2 py-1.5">
            <div className="text-xs font-medium text-slate-900 truncate">
              {user.displayName || 'Dealership Account'}
            </div>
            <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
          </div>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="mt-1 w-full flex items-center gap-2 px-2 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200">
          <div className="h-14 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="lg:hidden font-bold tracking-tight text-slate-900 font-[var(--font-display)] whitespace-nowrap shrink-0">
                StockBook
              </span>
              <span className="hidden lg:inline text-slate-400 whitespace-nowrap shrink-0">
                StockBook
              </span>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 truncate">
                {sectionLabelMap[activeTab]}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={primaryAction.disabled}
                onClick={primaryAction.onClick}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>{primaryAction.label}</span>
              </button>
              <button
                type="button"
                onClick={() => void signOut(auth)}
                aria-label="Sign out"
                className="lg:hidden p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mobile Tab Bar (non-sticky inside flow below header? Keeping single compact row <= 15% mobile vh) */}
          <nav
            className="lg:hidden flex items-center gap-1 px-4 pb-2 overflow-x-auto border-t border-slate-100 pt-2"
            aria-label="Mobile navigation"
          >
            {navItems.map((nav) => {
              const active = activeTab === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(nav.id);
                    setSearchQuery('');
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {nav.label} <span className="num opacity-75 ml-0.5">{nav.count}</span>
                </button>
              );
            })}
          </nav>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-6xl w-full mx-auto space-y-6">
          {/* 4-Metric Summary Strip (single flat elevation, hairline dividers) */}
          <section
            aria-label="Stock summary"
            className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-200"
          >
            <div className="px-4 py-3.5 sm:px-5">
              <div className="text-xs text-slate-500">Units in stock</div>
              <div className="mt-1 text-xl font-semibold text-slate-900 num">
                {formatQty(summary.totalUnits)}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">
                {summary.totalItems} {summary.totalItems === 1 ? 'item' : 'items'}
              </div>
            </div>

            <div className="px-4 py-3.5 sm:px-5">
              <div className="text-xs text-slate-500">Inventory value</div>
              <div className="mt-1 text-xl font-semibold text-slate-900 num truncate">
                {formatMoney(summary.totalValue)}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">At unit price</div>
            </div>

            <div className="px-4 py-3.5 sm:px-5">
              <div className="text-xs text-slate-500">Pending orders</div>
              <div className="mt-1 text-xl font-semibold text-slate-900 num">
                {formatQty(summary.pendingOrderUnits)}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">
                {summary.pendingOrderCount}{' '}
                {summary.pendingOrderCount === 1 ? 'order' : 'orders'} waiting
              </div>
            </div>

            <div className="px-4 py-3.5 sm:px-5">
              <div className="text-xs text-slate-500">Total returns</div>
              <div className="mt-1 text-xl font-semibold text-slate-900 num">
                {formatQty(summary.totalReturnedUnits)}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">
                {summary.totalReturnedUnits > 0
                  ? `${formatQty(summary.restockedReturnedUnits)} restocked · ${formatQty(summary.damagedReturnedUnits)} damaged`
                  : `${formatQty(summary.totalOutUnits)} units went out`}
              </div>
            </div>
          </section>

          {/* Search Row */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="relative w-full sm:max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholderMap[activeTab]}
                aria-label={searchPlaceholderMap[activeTab]}
                className="w-full pl-9 pr-8 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-md placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {activeTab === 'inventory' && items.length > 0 && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Click Stock Out on any row to deduct automatically.</span>
              </div>
            )}
          </div>

          {/* Active Table */}
          {activeTab === 'inventory' && (
            <InventoryTable
              items={filteredItems}
              pendingOrderQtyByItem={pendingOrderQtyByItem}
              loading={loadingItems}
              searchQuery={searchQuery}
              onAddItem={() => setModal({ type: 'add-item' })}
              onEditItem={(item) => setModal({ type: 'edit-item', item })}
              onStockOut={(item) => setModal({ type: 'stock-out', preselectedItemId: item.id })}
              onNewOrder={(item) => setModal({ type: 'new-order', preselectedItemId: item.id })}
              onLogReturn={(item) => setModal({ type: 'log-return', preselectedItemId: item.id })}
            />
          )}

          {activeTab === 'orders' && (
            <OrdersTable
              orders={filteredOrders}
              existingItemIds={existingItemIds}
              loading={loadingOrders}
              searchQuery={searchQuery}
              hasItems={items.length > 0}
              onNewOrder={() => setModal({ type: 'new-order' })}
              onAddItemFirst={() => {
                setActiveTab('inventory');
                setModal({ type: 'add-item' });
              }}
              onMarkReceived={async (order) => {
                try {
                  await markOrderReceived(order.id);
                  showToast(
                    `Received +${formatQty(order.quantity)} ${order.unit} of ${order.itemName}. Stock updated.`,
                  );
                } catch (err) {
                  showToast(
                    err instanceof Error ? err.message : 'Could not receive order.',
                    'error',
                  );
                }
              }}
              onDeleteOrder={async (order) => {
                await deleteStockOrder(order.id);
                showToast(`Removed order for ${order.itemName}.`, 'neutral');
              }}
            />
          )}

          {activeTab === 'stock-out' && (
            <StockOutTable
              entries={filteredOuts}
              loading={loadingOuts}
              searchQuery={searchQuery}
              hasItems={items.length > 0}
              onRecordOut={() => setModal({ type: 'stock-out' })}
              onAddItemFirst={() => {
                setActiveTab('inventory');
                setModal({ type: 'add-item' });
              }}
              onDeleteEntry={async (entry, restoreStock) => {
                await deleteStockOut(entry, restoreStock);
                showToast(
                  restoreStock
                    ? `Undid entry and restored +${formatQty(entry.quantity)} ${entry.unit} to ${entry.itemName}.`
                    : `Removed stock-out log for ${entry.itemName}.`,
                  'neutral',
                );
              }}
            />
          )}

          {activeTab === 'returns' && (
            <ReturnsTable
              entries={filteredReturns}
              loading={loadingReturns}
              searchQuery={searchQuery}
              hasItems={items.length > 0}
              onLogReturn={() => setModal({ type: 'log-return' })}
              onAddItemFirst={() => {
                setActiveTab('inventory');
                setModal({ type: 'add-item' });
              }}
              onDeleteReturn={async (entry, reverseRestock) => {
                try {
                  await deleteStockReturn(entry, reverseRestock);
                  showToast(
                    reverseRestock
                      ? `Removed return and deducted ${formatQty(entry.quantity)} ${entry.unit} from ${entry.itemName}.`
                      : `Removed return entry for ${entry.itemName}.`,
                    'neutral',
                  );
                } catch (err) {
                  showToast(
                    err instanceof Error ? err.message : 'Could not remove return.',
                    'error',
                  );
                }
              }}
            />
          )}
        </main>
      </div>

      {/* Action Modal */}
      <ActionModal
        modal={modal}
        items={items}
        onClose={() => setModal({ type: 'closed' })}
        onCreateItem={async (input) => {
          await createInventoryItem(user.uid, input);
          showToast(`Added ${input.name} (${formatQty(input.quantity)} ${input.unit}).`);
        }}
        onUpdateItem={async (itemId, input) => {
          await updateInventoryItem(itemId, input);
          showToast(`Updated ${input.name}.`);
        }}
        onDeleteItem={async (item) => {
          await deleteInventoryItem(item.id);
          showToast(`Deleted ${item.name} from inventory.`, 'neutral');
        }}
        onRecordStockOut={async (itemId, input) => {
          const res = await recordStockOut(user.uid, itemId, input);
          showToast(
            `Deducted ${formatQty(input.quantity)} from ${res.itemName} (${formatQty(res.remaining)} left).`,
          );
        }}
        onCreateOrder={async (item, input) => {
          await createStockOrder(user.uid, item, input);
          showToast(`Order logged: ${formatQty(input.quantity)} ${item.unit} of ${item.name}.`);
        }}
        onRecordReturn={async (itemId, input) => {
          const res = await recordStockReturn(user.uid, itemId, input);
          showToast(
            res.restocked
              ? `Return restocked: +${formatQty(input.quantity)} added to ${res.itemName}.`
              : `Logged ${formatQty(input.quantity)} damaged return for ${res.itemName}.`,
          );
        }}
      />

      {/* Toast Feedback */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-2.5 rounded-md text-xs font-medium shadow-md border ${
            toast.tone === 'error'
              ? 'bg-red-600 text-white border-red-700'
              : 'bg-slate-900 text-white border-slate-800'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
