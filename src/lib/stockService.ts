import {
  collection,
  deleteDoc,
  doc,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { roundMoney } from './format';
import { LIMITS } from '../types';
import type { InventoryItem, StockOut, StockReturn } from '../types';

function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export interface InventoryItemInput {
  name: string;
  unit: string;
  quantity: number;
  unitPrice: number;
}

export async function createInventoryItem(uid: string, input: InventoryItemInput): Promise<void> {
  const name = clampString(input.name, LIMITS.NAME_MAX);
  const unit = clampString(input.unit || 'pcs', LIMITS.UNIT_MAX);
  const quantity = Math.trunc(input.quantity);
  const unitPrice = roundMoney(input.unitPrice);

  if (name.length < LIMITS.NAME_MIN) throw new Error('Item name is required.');
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > LIMITS.QTY_MAX) {
    throw new Error('Quantity must be a whole number (0 or more).');
  }
  if (!Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > LIMITS.PRICE_MAX) {
    throw new Error('Unit price must be 0 or more.');
  }

  const ref = doc(collection(db, 'inventory'));
  try {
    await setDoc(ref, {
      name,
      sku: '',
      unit,
      quantity,
      unitPrice,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `inventory/${ref.id}`);
  }
}

export async function updateInventoryItem(
  itemId: string,
  input: InventoryItemInput,
): Promise<void> {
  const name = clampString(input.name, LIMITS.NAME_MAX);
  const unit = clampString(input.unit || 'pcs', LIMITS.UNIT_MAX);
  const quantity = Math.trunc(input.quantity);
  const unitPrice = roundMoney(input.unitPrice);

  if (name.length < LIMITS.NAME_MIN) throw new Error('Item name is required.');
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > LIMITS.QTY_MAX) {
    throw new Error('Quantity must be a whole number (0 or more).');
  }
  if (!Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > LIMITS.PRICE_MAX) {
    throw new Error('Unit price must be 0 or more.');
  }

  const path = `inventory/${itemId}`;
  try {
    await updateDoc(doc(db, 'inventory', itemId), {
      name,
      sku: '',
      unit,
      quantity,
      unitPrice,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInventoryItem(itemId: string): Promise<void> {
  const path = `inventory/${itemId}`;
  try {
    await deleteDoc(doc(db, 'inventory', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface StockOrderInput {
  quantity: number;
  unitPrice: number;
  supplier: string;
  note: string;
}

export async function createStockOrder(
  uid: string,
  item: InventoryItem,
  input: StockOrderInput,
): Promise<void> {
  const quantity = Math.trunc(input.quantity);
  const unitPrice = roundMoney(input.unitPrice);
  const supplier = clampString(input.supplier, LIMITS.SUPPLIER_MAX);
  const note = clampString(input.note, LIMITS.NOTE_MAX);

  if (!Number.isInteger(quantity) || quantity <= 0 || quantity > LIMITS.QTY_MAX) {
    throw new Error('Order quantity must be a whole number greater than 0.');
  }
  if (!Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > LIMITS.PRICE_MAX) {
    throw new Error('Unit price must be 0 or more.');
  }

  const ref = doc(collection(db, 'orders'));
  try {
    await setDoc(ref, {
      itemId: item.id,
      itemName: clampString(item.name, LIMITS.NAME_MAX),
      unit: clampString(item.unit, LIMITS.UNIT_MAX),
      quantity,
      unitPrice,
      totalAmount: roundMoney(quantity * unitPrice),
      supplier,
      note,
      status: 'pending',
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${ref.id}`);
  }
}

export async function markOrderReceived(orderId: string): Promise<void> {
  const orderRef = doc(db, 'orders', orderId);
  try {
    await runTransaction(db, async (tx) => {
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) throw new Error('Order no longer exists.');
      const orderData = orderSnap.data();
      if (orderData.status !== 'pending') {
        throw new Error('This order has already been received.');
      }

      const itemRef = doc(db, 'inventory', orderData.itemId as string);
      const itemSnap = await tx.get(itemRef);
      if (!itemSnap.exists()) {
        throw new Error('The linked inventory item was deleted. Please re-add it first.');
      }

      const currentQty = Number(itemSnap.data().quantity) || 0;
      const orderQty = Number(orderData.quantity) || 0;
      const nextQty = currentQty + orderQty;
      if (nextQty > LIMITS.QTY_MAX) {
        throw new Error('Resulting stock exceeds the maximum allowed quantity.');
      }

      const now = serverTimestamp();
      tx.update(itemRef, {
        quantity: nextQty,
        updatedAt: now,
      });
      tx.update(orderRef, {
        status: 'received',
        receivedAt: now,
        updatedAt: now,
      });
    });
  } catch (error) {
    if (error instanceof Error && (
      error.message.includes('no longer exists') ||
      error.message.includes('already been received') ||
      error.message.includes('was deleted') ||
      error.message.includes('exceeds the maximum')
    )) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function deleteStockOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'orders', orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface StockOutInput {
  quantity: number;
  unitPrice: number;
  party: string;
  note: string;
}

export async function recordStockOut(
  uid: string,
  itemId: string,
  input: StockOutInput,
): Promise<{ itemName: string; remaining: number }> {
  const quantity = Math.trunc(input.quantity);
  const unitPrice = roundMoney(input.unitPrice);
  const party = clampString(input.party, LIMITS.PARTY_MAX);
  const note = clampString(input.note, LIMITS.NOTE_MAX);

  if (!Number.isInteger(quantity) || quantity <= 0 || quantity > LIMITS.QTY_MAX) {
    throw new Error('Quantity must be a whole number greater than 0.');
  }
  if (!Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > LIMITS.PRICE_MAX) {
    throw new Error('Unit price must be 0 or more.');
  }

  const itemRef = doc(db, 'inventory', itemId);
  const outRef = doc(collection(db, 'stock_outs'));
  let result = { itemName: '', remaining: 0 };

  try {
    await runTransaction(db, async (tx) => {
      const itemSnap = await tx.get(itemRef);
      if (!itemSnap.exists()) throw new Error('Selected item was not found in inventory.');

      const data = itemSnap.data();
      const currentQty = Number(data.quantity) || 0;
      if (quantity > currentQty) {
        throw new Error(`Only ${currentQty} ${String(data.unit || 'pcs')} available in stock.`);
      }

      const nextQty = currentQty - quantity;
      const now = serverTimestamp();

      tx.update(itemRef, {
        quantity: nextQty,
        updatedAt: now,
      });

      tx.set(outRef, {
        itemId,
        itemName: clampString(String(data.name), LIMITS.NAME_MAX),
        unit: clampString(String(data.unit || 'pcs'), LIMITS.UNIT_MAX),
        quantity,
        unitPrice,
        totalAmount: roundMoney(quantity * unitPrice),
        party,
        note,
        ownerId: uid,
        createdAt: now,
      });

      result = { itemName: String(data.name), remaining: nextQty };
    });
    return result;
  } catch (error) {
    if (error instanceof Error && (
      error.message.includes('not found in inventory') ||
      error.message.includes('available in stock')
    )) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `stock_outs/${outRef.id}`);
  }
}

export async function deleteStockOut(entry: StockOut, restoreStock: boolean): Promise<void> {
  const outRef = doc(db, 'stock_outs', entry.id);
  const itemRef = doc(db, 'inventory', entry.itemId);
  try {
    await runTransaction(db, async (tx) => {
      const outSnap = await tx.get(outRef);
      if (!outSnap.exists()) return;

      if (restoreStock) {
        const itemSnap = await tx.get(itemRef);
        if (itemSnap.exists()) {
          const currentQty = Number(itemSnap.data().quantity) || 0;
          const nextQty = Math.min(LIMITS.QTY_MAX, currentQty + entry.quantity);
          tx.update(itemRef, {
            quantity: nextQty,
            updatedAt: serverTimestamp(),
          });
        }
      }
      tx.delete(outRef);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `stock_outs/${entry.id}`);
  }
}

export interface StockReturnInput {
  quantity: number;
  unitPrice: number;
  party: string;
  reason: string;
  restocked: boolean;
}

export async function recordStockReturn(
  uid: string,
  itemId: string,
  input: StockReturnInput,
): Promise<{ itemName: string; restocked: boolean }> {
  const quantity = Math.trunc(input.quantity);
  const unitPrice = roundMoney(input.unitPrice);
  const party = clampString(input.party, LIMITS.PARTY_MAX);
  const reason = clampString(input.reason, LIMITS.REASON_MAX);
  const restocked = Boolean(input.restocked);

  if (!Number.isInteger(quantity) || quantity <= 0 || quantity > LIMITS.QTY_MAX) {
    throw new Error('Return quantity must be a whole number greater than 0.');
  }
  if (!Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > LIMITS.PRICE_MAX) {
    throw new Error('Unit price must be 0 or more.');
  }

  const itemRef = doc(db, 'inventory', itemId);
  const returnRef = doc(collection(db, 'returns'));
  let itemName = '';

  try {
    await runTransaction(db, async (tx) => {
      const itemSnap = await tx.get(itemRef);
      if (!itemSnap.exists()) throw new Error('Selected item was not found in inventory.');

      const data = itemSnap.data();
      itemName = String(data.name);
      const now = serverTimestamp();

      if (restocked) {
        const currentQty = Number(data.quantity) || 0;
        const nextQty = currentQty + quantity;
        if (nextQty > LIMITS.QTY_MAX) {
          throw new Error('Restocking exceeds the maximum allowed stock quantity.');
        }
        tx.update(itemRef, {
          quantity: nextQty,
          updatedAt: now,
        });
      }

      tx.set(returnRef, {
        itemId,
        itemName: clampString(itemName, LIMITS.NAME_MAX),
        unit: clampString(String(data.unit || 'pcs'), LIMITS.UNIT_MAX),
        quantity,
        unitPrice,
        totalAmount: roundMoney(quantity * unitPrice),
        party,
        reason,
        restocked,
        ownerId: uid,
        createdAt: now,
      });
    });
    return { itemName, restocked };
  } catch (error) {
    if (error instanceof Error && (
      error.message.includes('not found in inventory') ||
      error.message.includes('exceeds the maximum')
    )) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `returns/${returnRef.id}`);
  }
}

export async function deleteStockReturn(
  entry: StockReturn,
  reverseRestock: boolean,
): Promise<void> {
  const returnRef = doc(db, 'returns', entry.id);
  const itemRef = doc(db, 'inventory', entry.itemId);
  try {
    await runTransaction(db, async (tx) => {
      const returnSnap = await tx.get(returnRef);
      if (!returnSnap.exists()) return;

      if (reverseRestock && entry.restocked) {
        const itemSnap = await tx.get(itemRef);
        if (itemSnap.exists()) {
          const currentQty = Number(itemSnap.data().quantity) || 0;
          if (currentQty < entry.quantity) {
            throw new Error(
              `Only ${currentQty} ${entry.unit} remain in stock—cannot deduct ${entry.quantity}. Use "Log only" instead.`,
            );
          }
          tx.update(itemRef, {
            quantity: currentQty - entry.quantity,
            updatedAt: serverTimestamp(),
          });
        }
      }
      tx.delete(returnRef);
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('remain in stock')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.DELETE, `returns/${entry.id}`);
  }
}
