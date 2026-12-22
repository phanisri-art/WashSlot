import { Settings } from '../config/settings';
import {
  addDays, checkInWindow, generateSlotStarts, isOnSlotGrid, isValidDateString, localDateString, slotEnd,
} from './time.util';

const s: Settings = {
  slotMinutes: 60, dayStartHour: 6, dayEndHour: 22, tzOffsetMinutes: 330,
  checkinGraceMinutes: 10, checkinEarlyMinutes: 5, maxActiveBookings: 2, reminderMinutes: 15, bookingHorizonDays: 7,
};

describe('time.util', () => {
  it('generates one slot per hour between 06:00 and 22:00 local time', () => {
    const slots = generateSlotStarts('2026-11-05', s);
    expect(slots).toHaveLength(16);
    expect(slots[0].toISOString()).toBe('2026-11-05T00:30:00.000Z'); // 06:00 IST
    expect(slotEnd(slots[15], s).toISOString()).toBe('2026-11-05T16:30:00.000Z'); // 22:00 IST
  });

  it('slot length is configurable', () => {
    expect(generateSlotStarts('2026-11-05', { ...s, slotMinutes: 30 })).toHaveLength(32);
    expect(generateSlotStarts('2026-11-05', { ...s, slotMinutes: 90 })).toHaveLength(10);
  });

  it('accepts only instants that sit exactly on the slot grid', () => {
    const slots = generateSlotStarts('2026-11-05', s);
    expect(isOnSlotGrid(slots[3], s)).toBe(true);
    expect(isOnSlotGrid(new Date(slots[3].getTime() + 30 * 60_000), s)).toBe(false);
    expect(isOnSlotGrid(new Date(slots[3].getTime() + 1000), s)).toBe(false);
    expect(isOnSlotGrid(new Date(slots[0].getTime() - 3_600_000), s)).toBe(false); // 05:00 local
    expect(isOnSlotGrid(new Date(slots[15].getTime() + 3_600_000), s)).toBe(false); // 22:00 local (no room for a slot)
    expect(isOnSlotGrid(new Date('nope'), s)).toBe(false);
  });

  it('computes the check-in window from early/grace settings', () => {
    const start = new Date('2026-11-05T05:00:00.000Z');
    const w = checkInWindow(start, s);
    expect(w.opensAt.toISOString()).toBe('2026-11-05T04:55:00.000Z');
    expect(w.closesAt.toISOString()).toBe('2026-11-05T05:10:00.000Z');
    expect(checkInWindow(start, { ...s, checkinGraceMinutes: 20 }).closesAt.toISOString()).toBe('2026-11-05T05:20:00.000Z');
  });

  it('validates and shifts dates', () => {
    expect(isValidDateString('2026-02-28')).toBe(true);
    expect(isValidDateString('2026-02-30')).toBe(false);
    expect(isValidDateString('05-11-2026')).toBe(false);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(localDateString(new Date('2026-11-05T19:00:00.000Z'), s)).toBe('2026-11-06'); // 00:30 IST next day
  });
});
