import type { Timestamp } from 'firebase/firestore';

/** Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules */
export const LIMITS = {
  NAME_MIN: 1,
  NAME_MAX: 100,
  SKU_MAX: 40,
  UNIT_MIN: 1,
  UNIT_MAX: 20,
  PARTY_MAX: 100,
  SUPPLIER_MAX: 100,
  NOTE_MAX: 250,
  REASON_MAX: 250,
  ID_MAX: 128,
  QTY_MAX: 10_000_000,
  PRICE_MAX: 1_000_000_000,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
} as const;

export type NavTab = 'inventory' | 'orders' | 'stock-out' | 'returns';

export type OrderStatus = 'pending' | 'received';

export interface InventoryItem {
  id: string;
  name: string;
  sku: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  ownerId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface StockOrder {
  id: string;
  itemId: string;
  itemName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  supplier: string;
  note: string;
  status: OrderStatus;
  ownerId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  receivedAt?: Timestamp | null;
}

export interface StockOut {
  id: string;
  itemId: string;
  itemName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  party: string;
  note: string;
  ownerId: string;
  createdAt: Timestamp | null;
}

export interface StockReturn {
  id: string;
  itemId: string;
  itemName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  party: string;
  reason: string;
  restocked: boolean;
  ownerId: string;
  createdAt: Timestamp | null;
}

export type ModalState =
  | { type: 'closed' }
  | { type: 'add-item' }
  | { type: 'edit-item'; item: InventoryItem }
  | { type: 'stock-out'; preselectedItemId?: string }
  | { type: 'new-order'; preselectedItemId?: string }
  | { type: 'log-return'; preselectedItemId?: string };

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'neutral' | 'success' | 'error';
}
