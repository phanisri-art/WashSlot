/** All business rules come from environment variables, read at call time (testable, no hard-coded times). */
export interface Settings {
  slotMinutes: number;
  dayStartHour: number;
  dayEndHour: number;
  tzOffsetMinutes: number;
  checkinGraceMinutes: number;
  checkinEarlyMinutes: number;
  maxActiveBookings: number;
  reminderMinutes: number;
  bookingHorizonDays: number;
}

const num = (name: string, fallback: number): number => {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
};

export function getSettings(): Settings {
  return {
    slotMinutes: num('SLOT_MINUTES', 60),
    dayStartHour: num('DAY_START_HOUR', 6),
    dayEndHour: num('DAY_END_HOUR', 22),
    tzOffsetMinutes: num('SLOT_TZ_OFFSET_MINUTES', 330),
    checkinGraceMinutes: num('CHECKIN_GRACE_MINUTES', 10),
    checkinEarlyMinutes: num('CHECKIN_EARLY_MINUTES', 5),
    maxActiveBookings: num('MAX_ACTIVE_BOOKINGS_PER_USER', 2),
    reminderMinutes: num('REMINDER_MINUTES', 15),
    bookingHorizonDays: num('BOOKING_HORIZON_DAYS', 7),
  };
}

export function requireSecret(name: string): string {
  const v = process.env[name];
  if (!v || v.length < 16) {
    throw new Error(`${name} must be set to a random string of at least 16 characters (see backend/.env.example)`);
  }
  return v;
}
export const accessSecret = () => requireSecret('JWT_ACCESS_SECRET');
export const refreshSecret = () => requireSecret('JWT_REFRESH_SECRET');
