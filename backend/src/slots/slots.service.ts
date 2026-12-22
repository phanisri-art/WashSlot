import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { isMachineBlocked } from '../common/maintenance.util';
import { generateSlotStarts, isValidDateString, localDateString, localHour, slotEnd } from '../common/time.util';
import { getSettings } from '../config/settings';
import { ACTIVE_STATUSES } from '../bookings/bookings.service';
import { PrismaService } from '../prisma/prisma.service';
import { rankSlots, SlotCandidate } from './recommend.util';

export type SlotState = 'AVAILABLE' | 'BOOKED' | 'UNAVAILABLE' | 'PAST';

export interface SlotView {
  startsAt: string;
  endsAt: string;
  status: SlotState;
  bookedByMe: boolean;
  myBookingId: string | null;
  waitlistCount: number;
  myWaitlistEntryId: string | null;
}

@Injectable()
export class SlotsService {
  constructor(private prisma: PrismaService) {}

  /** Slots are computed from configuration; occupancy comes from the bookings table (single source of truth). */
  async getSlots(machineId: string, date: string, userId?: string): Promise<SlotView[]> {
    if (!isValidDateString(date)) throw new BadRequestException('date must be in YYYY-MM-DD format');
    const s = getSettings();
    const machine = await this.prisma.machine.findUnique({ where: { id: machineId } });
    if (!machine) throw new NotFoundException('Machine not found');

    const starts = generateSlotStarts(date, s);
    if (starts.length === 0) return [];
    const winStart = starts[0];
    const winEnd = slotEnd(starts[starts.length - 1], s);

    const [bookings, waiting, windows] = await Promise.all([
      this.prisma.booking.findMany({
        where: { machineId, status: { in: ACTIVE_STATUSES }, startsAt: { gte: winStart, lt: winEnd } },
        select: { id: true, userId: true, startsAt: true },
      }),
      this.prisma.waitlistEntry.findMany({
        where: { machineId, status: 'WAITING', startsAt: { gte: winStart, lt: winEnd } },
        select: { id: true, userId: true, startsAt: true },
      }),
      this.prisma.maintenanceRecord.findMany({
        where: { machineId, startsAt: { lt: winEnd }, OR: [{ endsAt: null }, { endsAt: { gt: winStart } }] },
      }),
    ]);

    const bookingByStart = new Map(bookings.map((b) => [b.startsAt.getTime(), b]));
    const now = Date.now();

    return starts.map((start) => {
      const end = slotEnd(start, s);
      const booking = bookingByStart.get(start.getTime());
      const waiters = waiting.filter((w) => w.startsAt.getTime() === start.getTime());
      let status: SlotState = 'AVAILABLE';
      if (start.getTime() <= now) status = 'PAST';
      else if (isMachineBlocked(machine.status, windows, start, end)) status = 'UNAVAILABLE';
      else if (booking) status = 'BOOKED';
      return {
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
        status,
        bookedByMe: !!booking && booking.userId === userId,
        myBookingId: booking && booking.userId === userId ? booking.id : null,
        waitlistCount: waiters.length,
        myWaitlistEntryId: waiters.find((w) => w.userId === userId)?.id ?? null,
      };
    });
  }

  async getAllMachinesSlots(date: string, userId?: string) {
    const machines = await this.prisma.machine.findMany({ orderBy: { name: 'asc' } });
    return Promise.all(
      machines.map(async (m) => ({
        machine: { id: m.id, name: m.name, status: m.status },
        slots: await this.getSlots(m.id, date, userId),
      })),
    );
  }

  /**
   * "Recommended slot": among the still-available slots of a day, suggest the quietest ones,
   * judged by how often that machine was booked at the same hour during the last 28 days.
   * Read-only; it never touches the booking path.
   */
  async recommend(date: string | undefined, machineId?: string, userId?: string, limit = 5) {
    const s = getSettings();
    const day = date ?? localDateString(new Date(), s);
    const machines = machineId
      ? await this.prisma.machine.findMany({ where: { id: machineId } })
      : await this.prisma.machine.findMany();
    if (machineId && machines.length === 0) throw new NotFoundException('Machine not found');

    const since = new Date(Date.now() - 28 * 86_400_000);
    const history = await this.prisma.booking.findMany({
      where: { startsAt: { gte: since, lt: new Date() }, status: { in: ['CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW'] } },
      select: { machineId: true, startsAt: true },
    });
    const counts = new Map<string, number>();
    for (const h of history) {
      const key = `${h.machineId}:${localHour(h.startsAt, s)}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    const candidates: SlotCandidate[] = [];
    for (const m of machines) {
      const slots = await this.getSlots(m.id, day, userId);
      for (const slot of slots) {
        if (slot.status !== 'AVAILABLE') continue;
        const start = new Date(slot.startsAt);
        candidates.push({ machineId: m.id, startsAt: start, historicalCount: counts.get(`${m.id}:${localHour(start, s)}`) ?? 0 });
      }
    }
    const names = new Map(machines.map((m) => [m.id, m.name]));
    return rankSlots(candidates, limit).map((c) => ({
      machineId: c.machineId,
      machineName: names.get(c.machineId),
      startsAt: c.startsAt.toISOString(),
      endsAt: slotEnd(c.startsAt, s).toISOString(),
      historicalBookings: c.historicalCount,
      reason:
        c.historicalCount === 0
          ? 'Usually quiet at this time'
          : `Booked ${c.historicalCount} time(s) at this hour in the last 4 weeks`,
    }));
  }
}
