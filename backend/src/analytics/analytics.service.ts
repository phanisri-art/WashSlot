import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { addDays, localDateString, localDayStart, localHour } from '../common/time.util';
import { getSettings } from '../config/settings';
import { PrismaService } from '../prisma/prisma.service';

const COUNTED = ['CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW'] as const; // slots that consumed machine time

const clampDays = (n: number, def: number) => Math.min(Math.max(Number.isFinite(n) && n > 0 ? Math.floor(n) : def, 1), 90);

@Injectable()
export class AnalyticsService {
  constructor(private prisma: PrismaService) {}

  async summary() {
    const s = getSettings();
    const now = new Date();
    const today = localDateString(now, s);
    const dayStart = localDayStart(today, s);
    const dayEnd = localDayStart(addDays(today, 1), s);

    const [totalStudents, totalBookings, todayBookings, activeBookings, cancelled, noShow, machines, grouped, maintenanceNow, runningNow] =
      await Promise.all([
        this.prisma.user.count({ where: { role: 'STUDENT' } }),
        this.prisma.booking.count(),
        this.prisma.booking.count({ where: { startsAt: { gte: dayStart, lt: dayEnd }, status: { not: 'CANCELLED' } } }),
        this.prisma.booking.count({ where: { status: { in: ['CONFIRMED', 'CHECKED_IN'] }, endsAt: { gt: now } } }),
        this.prisma.booking.count({ where: { status: 'CANCELLED' } }),
        this.prisma.booking.count({ where: { status: 'NO_SHOW' } }),
        this.prisma.machine.findMany({ select: { id: true, name: true, status: true } }),
        this.prisma.booking.groupBy({ by: ['machineId'], where: { status: { in: [...COUNTED] } }, _count: { _all: true } }),
        this.prisma.maintenanceRecord.findMany({
          where: { startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
          select: { machineId: true },
        }),
        this.prisma.booking.findMany({
          where: { status: 'CHECKED_IN', startsAt: { lte: now }, endsAt: { gt: now } },
          select: { machineId: true },
        }),
      ]);

    const maint = new Set(maintenanceNow.map((m) => m.machineId));
    const running = new Set(runningNow.map((r) => r.machineId));
    let available = 0;
    let inMaintenance = 0;
    let inUse = 0;
    for (const m of machines) {
      if (m.status === 'MAINTENANCE' || m.status === 'OUT_OF_SERVICE' || maint.has(m.id)) inMaintenance++;
      else if (running.has(m.id)) inUse++;
      else available++;
    }
    const top = [...grouped].sort((a, b) => b._count._all - a._count._all)[0];
    const topMachine = top ? machines.find((m) => m.id === top.machineId) : undefined;
    const pct = (n: number) => (totalBookings === 0 ? 0 : Math.round((n / totalBookings) * 1000) / 10);

    return {
      totalStudents,
      totalBookings,
      todayBookings,
      activeBookings,
      totalMachines: machines.length,
      availableMachines: available,
      inUseMachines: inUse,
      maintenanceMachines: inMaintenance,
      cancellationRate: pct(cancelled),
      noShowRate: pct(noShow),
      mostUsedMachine: topMachine ? { id: topMachine.id, name: topMachine.name, bookings: top._count._all } : null,
    };
  }

  private rangeBookings(days: number, extra: Prisma.BookingWhereInput = {}) {
    const s = getSettings();
    const today = localDateString(new Date(), s);
    const from = localDayStart(addDays(today, -(days - 1)), s);
    const to = localDayStart(addDays(today, 1), s);
    return { from, to, today, query: this.prisma.booking.findMany({ where: { startsAt: { gte: from, lt: to }, ...extra }, select: { machineId: true, startsAt: true, status: true } }) };
  }

  /** Bookings per local day for the last N days (status breakdown). */
  async daily(daysRaw = 14) {
    const s = getSettings();
    const days = clampDays(daysRaw, 14);
    const { today, query } = this.rangeBookings(days);
    const rows = await query;
    const out = Array.from({ length: days }, (_, i) => ({
      date: addDays(today, -(days - 1 - i)),
      total: 0,
      completed: 0,
      cancelled: 0,
      noShow: 0,
    }));
    const index = new Map(out.map((d, i) => [d.date, i]));
    for (const r of rows) {
      const i = index.get(localDateString(r.startsAt, s));
      if (i === undefined) continue;
      if (r.status === 'CANCELLED') out[i].cancelled++;
      else {
        out[i].total++;
        if (r.status === 'COMPLETED') out[i].completed++;
        if (r.status === 'NO_SHOW') out[i].noShow++;
      }
    }
    return out;
  }

  /** Booking counts per local hour of day (peak usage times). */
  async peakHours(daysRaw = 28) {
    const s = getSettings();
    const days = clampDays(daysRaw, 28);
    const { query } = this.rangeBookings(days, { status: { in: [...COUNTED] } });
    const rows = await query;
    const counts = new Map<number, number>();
    for (const r of rows) counts.set(localHour(r.startsAt, s), (counts.get(localHour(r.startsAt, s)) ?? 0) + 1);
    const out: { hour: number; label: string; bookings: number }[] = [];
    for (let h = s.dayStartHour; h < s.dayEndHour; h++) {
      out.push({ hour: h, label: `${String(h).padStart(2, '0')}:00`, bookings: counts.get(h) ?? 0 });
    }
    return out;
  }

  /** Booked slots divided by available slot capacity, per machine. */
  async utilization(daysRaw = 7) {
    const s = getSettings();
    const days = clampDays(daysRaw, 7);
    const machines = await this.prisma.machine.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } });
    const { query } = this.rangeBookings(days, { status: { in: [...COUNTED] } });
    const rows = await query;
    const slotsPerDay = Math.floor(((s.dayEndHour - s.dayStartHour) * 60) / s.slotMinutes);
    const capacity = slotsPerDay * days;
    return machines.map((m) => {
      const booked = rows.filter((r) => r.machineId === m.id).length;
      return {
        machineId: m.id,
        name: m.name,
        bookedSlots: booked,
        capacitySlots: capacity,
        utilizationPercent: capacity === 0 ? 0 : Math.round((booked / capacity) * 1000) / 10,
      };
    });
  }
}
