import type { DateKey } from './models';

export function toLocalDateKey(date = new Date()): DateKey {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
export function parseDateKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}
export function shiftDateKey(key: DateKey, days: number): DateKey {
  const date = parseDateKey(key); date.setDate(date.getDate() + days); return toLocalDateKey(date);
}
export function displayDate(key: DateKey): { title: string; weekday: string; full: string } {
  const date = parseDateKey(key);
  return {
    title: `${date.getMonth() + 1}月${date.getDate()}日`,
    weekday: new Intl.DateTimeFormat('zh-CN', { weekday: 'long' }).format(date),
    full: new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }).format(date)
  };
}
