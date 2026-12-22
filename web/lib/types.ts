export type MachineStatus = 'AVAILABLE' | 'IN_USE' | 'MAINTENANCE' | 'OUT_OF_SERVICE';
export type BookingStatus = 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';

export interface Machine {
  id: string;
  name: string;
  location: string | null;
  status: MachineStatus;
  effectiveStatus: MachineStatus;
}
export interface MaintenanceRecord {
  id: string;
  reason: string;
  startsAt: string;
  endsAt: string | null;
}
export interface Booking {
  id: string;
  startsAt: string;
  endsAt: string;
  status: BookingStatus;
  machine: { id: string; name: string };
  user: { id: string; name: string; email: string; roomNumber: string | null };
}
export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
export interface UserRow {
  id: string;
  email: string;
  name: string;
  roomNumber: string | null;
  role: 'STUDENT' | 'ADMIN';
  createdAt: string;
  _count: { bookings: number };
}
export interface Summary {
  totalStudents: number;
  totalBookings: number;
  todayBookings: number;
  activeBookings: number;
  totalMachines: number;
  availableMachines: number;
  inUseMachines: number;
  maintenanceMachines: number;
  cancellationRate: number;
  noShowRate: number;
  mostUsedMachine: { id: string; name: string; bookings: number } | null;
}
export interface DailyPoint { date: string; total: number; completed: number; cancelled: number; noShow: number }
export interface HourPoint { hour: number; label: string; bookings: number }
export interface UtilPoint { machineId: string; name: string; bookedSlots: number; capacitySlots: number; utilizationPercent: number }
