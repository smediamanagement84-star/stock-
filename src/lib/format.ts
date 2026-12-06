import type { Timestamp } from 'firebase/firestore';

export function roundMoney(amount: number): number {
  const safe = Number.isFinite(amount) ? amount : 0;
  return Math.round((safe + Number.EPSILON) * 100) / 100;
}

export function formatMoney(amount: number): string {
  const safe = roundMoney(amount);
  const hasDecimals = Math.abs(safe % 1) > 0.001;
  return `Rs. ${safe.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatQty(qty: number): string {
  const safe = Number.isFinite(qty) ? qty : 0;
  return safe.toLocaleString('en-IN');
}

export function formatTimestamp(ts: Timestamp | null | undefined): string {
  if (!ts) return 'Just now';
  try {
    const date = ts.toDate();
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function timestampMillis(ts: Timestamp | null | undefined): number {
  if (!ts) return Date.now();
  try {
    return ts.toMillis();
  } catch {
    return 0;
  }
}
