const pad = (n: number) => String(n).padStart(2, '0');

/** Hostel-local calendar date (YYYY-MM-DD), `offsetDays` from today, using the server-provided UTC offset. */
export function hostelDate(offsetDays: number, tzOffsetMinutes: number): string {
  const d = new Date(Date.now() + tzOffsetMinutes * 60_000 + offsetDays * 86_400_000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
export const fmtDay = (iso: string) => new Date(iso).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
export const fmtRange = (a: string, b: string) => `${fmtDay(a)}, ${fmtTime(a)} - ${fmtTime(b)}`;
export function dayChip(date: string): { top: string; bottom: string } {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return { top: dt.toLocaleDateString([], { weekday: 'short', timeZone: 'UTC' }), bottom: String(d) };
}
