// The API uses DateOnly ("yyyy-MM-dd") for task/project dates, so we compare and format
// those as plain calendar dates in the user's local time zone (never via UTC conversions).

const pad = (n: number) => String(n).padStart(2, '0');

export function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayIso(now = new Date()): string {
  return toIsoDate(now);
}

/** "2026-12-19" -> local midnight on that date. */
export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, days: number): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

/** Whole calendar days from a to b (positive when b is later). */
export function diffDays(a: string, b: string): number {
  const ms = parseIsoDate(b).getTime() - parseIsoDate(a).getTime();
  return Math.round(ms / 86_400_000);
}

const shortFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
const shortYearFmt = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'long' });
const longFmt = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/** "19 Dec", or "19 Dec 2027" when it isn't the current year. */
export function formatDate(iso: string, now = new Date()): string {
  const d = parseIsoDate(iso);
  return d.getFullYear() === now.getFullYear() ? shortFmt.format(d) : shortYearFmt.format(d);
}

/** "Monday" */
export function formatWeekday(iso: string): string {
  return weekdayFmt.format(parseIsoDate(iso));
}

export function formatLongDate(d = new Date()): string {
  return longFmt.format(d);
}

/**
 * Notification timestamps are UTC, but EF Core returns them without a "Z", which JavaScript
 * would parse as local time. Treat a missing offset as UTC.
 */
export function parseServerUtc(value: string): Date {
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value);
  return new Date(hasZone ? value : `${value}Z`);
}

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

export function timeAgo(date: Date, now = new Date()): string {
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 45) return 'just now';
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), 'minute');
  if (abs < 86_400) return rtf.format(Math.round(seconds / 3600), 'hour');
  if (abs < 86_400 * 30) return rtf.format(Math.round(seconds / 86_400), 'day');
  return shortYearFmt.format(date);
}
