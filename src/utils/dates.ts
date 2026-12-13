import { Timestamp } from 'firebase/firestore';

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function createNinetyDayExpiryTimestamp(): Timestamp {
  return Timestamp.fromMillis(Date.now() + NINETY_DAYS_MS);
}

export function toDate(ts: Timestamp | Date | null | undefined): Date | null {
  if (!ts) return null;
  if (ts instanceof Date) return ts;
  if (typeof ts.toDate === 'function') return ts.toDate();
  return null;
}

export function formatDateId(ts: Timestamp | Date | null | undefined): string {
  const date = toDate(ts);
  if (!date) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function getRemainingDays(expiresAt: Timestamp | Date | null | undefined): number {
  const date = toDate(expiresAt);
  if (!date) return 0;
  const diff = date.getTime() - Date.now();
  return Math.ceil(diff / DAY_MS);
}

export function isPostActuallyExpired(expiresAt: Timestamp | Date | null | undefined): boolean {
  const date = toDate(expiresAt);
  if (!date) return false;
  return date.getTime() <= Date.now();
}

export function isPostExpiringSoon(expiresAt: Timestamp | Date | null | undefined): boolean {
  const days = getRemainingDays(expiresAt);
  return days > 0 && days <= 7;
}
