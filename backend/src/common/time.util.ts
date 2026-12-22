import { Settings } from '../config/settings';

const MIN = 60_000;
const pad = (n: number) => String(n).padStart(2, '0');
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Shifts an instant so that its getUTC* fields show hostel-local wall-clock time. */
export function shiftToLocal(d: Date, s: Settings): Date {
  return new Date(d.getTime() + s.tzOffsetMinutes * MIN);
}

export function localDateString(d: Date, s: Settings): string {
  const l = shiftToLocal(d, s);
  return `${l.getUTCFullYear()}-${pad(l.getUTCMonth() + 1)}-${pad(l.getUTCDate())}`;
}

export function localHour(d: Date, s: Settings): number {
  return shiftToLocal(d, s).getUTCHours();
}

export function isValidDateString(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** The instant at which the given local calendar day starts (00:00 local). */
export function localDayStart(date: string, s: Settings): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) - s.tzOffsetMinutes * MIN);
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

export function slotEnd(start: Date, s: Settings): Date {
  return new Date(start.getTime() + s.slotMinutes * MIN);
}

/** All slot start instants of a local day, derived purely from configuration. */
export function generateSlotStarts(date: string, s: Settings): Date[] {
  const base = localDayStart(date, s).getTime();
  const out: Date[] = [];
  for (let m = s.dayStartHour * 60; m + s.slotMinutes <= s.dayEndHour * 60; m += s.slotMinutes) {
    out.push(new Date(base + m * MIN));
  }
  return out;
}

export function isOnSlotGrid(d: Date, s: Settings): boolean {
  if (Number.isNaN(d.getTime())) return false;
  const l = shiftToLocal(d, s);
  if (l.getUTCSeconds() !== 0 || l.getUTCMilliseconds() !== 0) return false;
  const minutes = l.getUTCHours() * 60 + l.getUTCMinutes();
  const first = s.dayStartHour * 60;
  return minutes >= first && minutes + s.slotMinutes <= s.dayEndHour * 60 && (minutes - first) % s.slotMinutes === 0;
}

export function checkInWindow(start: Date, s: Settings): { opensAt: Date; closesAt: Date } {
  return {
    opensAt: new Date(start.getTime() - s.checkinEarlyMinutes * MIN),
    closesAt: new Date(start.getTime() + s.checkinGraceMinutes * MIN),
  };
}

/** e.g. "Tue 4 Nov, 10:00" in hostel-local time. */
export function formatSlot(d: Date, s: Settings): string {
  const l = shiftToLocal(d, s);
  return `${DAYS[l.getUTCDay()]} ${l.getUTCDate()} ${MONTHS[l.getUTCMonth()]}, ${pad(l.getUTCHours())}:${pad(l.getUTCMinutes())}`;
}
