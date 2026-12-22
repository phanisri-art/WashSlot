export type MachineStatus = 'AVAILABLE' | 'IN_USE' | 'MAINTENANCE' | 'OUT_OF_SERVICE';
export type BookingStatus = 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
export type SlotState = 'AVAILABLE' | 'BOOKED' | 'UNAVAILABLE' | 'PAST';

export interface User { id: string; email: string; name: string; roomNumber: string | null; role: 'STUDENT' | 'ADMIN' }
export interface Machine { id: string; name: string; location: string | null; status: MachineStatus; effectiveStatus: MachineStatus }
export interface Slot {
  startsAt: string; endsAt: string; status: SlotState; bookedByMe: boolean; myBookingId: string | null;
  waitlistCount: number; myWaitlistEntryId: string | null;
}
export interface Booking {
  id: string; startsAt: string; endsAt: string; status: BookingStatus;
  machine: { id: string; name: string };
  checkInWindow?: { opensAt: string; closesAt: string };
}
export interface WaitlistItem { id: string; startsAt: string; endsAt: string; position: number; machine: { id: string; name: string } | null }
export interface AppNotification { id: string; type: string; title: string; body: string; readAt: string | null; createdAt: string }
export interface Recommended { machineId: string; machineName?: string; startsAt: string; endsAt: string; reason: string }
export interface PublicConfig { slotMinutes: number; checkinGraceMinutes: number; checkinEarlyMinutes: number; maxActiveBookings: number; bookingHorizonDays: number; timezoneOffsetMinutes: number }
