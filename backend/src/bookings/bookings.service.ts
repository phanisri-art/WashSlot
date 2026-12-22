import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { BookingStatus, Prisma, Role } from '@prisma/client';
import { checkInWindow, formatSlot, isOnSlotGrid, localDayStart, slotEnd } from '../common/time.util';
import { isMachineBlocked } from '../common/maintenance.util';
import { getSettings } from '../config/settings';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { CreateBookingDto } from './dto/booking.dto';

export const ACTIVE_STATUSES: BookingStatus[] = ['CONFIRMED', 'CHECKED_IN'];
const FINISHED_STATUSES: BookingStatus[] = ['COMPLETED', 'CANCELLED', 'NO_SHOW'];

export const BOOKING_INCLUDE = {
  machine: { select: { id: true, name: true } },
  user: { select: { id: true, name: true, email: true, roomNumber: true } },
} satisfies Prisma.BookingInclude;

/** Raised when the slot is taken (or being taken) by someone else. */
export class SlotTakenException extends ConflictException {}

@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private notifications: NotificationsService,
  ) {}

  // ------------------------------------------------------------------ create

  async create(userId: string, dto: CreateBookingDto) {
    const booking = await this.createBooking(userId, dto.machineId, new Date(dto.startsAt));
    const s = getSettings();
    await this.notifications.notify(
      userId,
      'BOOKING_CONFIRMED',
      'Booking confirmed',
      `${booking.machine.name} on ${formatSlot(booking.startsAt, s)}`,
    );
    return booking;
  }

  /**
   * Core booking engine. Safety layers (outermost first):
   *  1. Redis lock per machine+slot  - cheap fast-fail for simultaneous clicks (fails open)
   *  2. DB transaction + SELECT ... FOR UPDATE on the machine row - serialises bookings per machine
   *  3. Pre-checks (limits, overlap, maintenance) inside that transaction
   *  4. PostgreSQL EXCLUDE constraints - the final, unbypassable guarantee
   */
  async createBooking(userId: string, machineId: string, start: Date) {
    const s = getSettings();
    if (!isOnSlotGrid(start, s)) throw new BadRequestException('startsAt must be the start of a valid slot');
    const now = new Date();
    if (start.getTime() <= now.getTime()) throw new BadRequestException('Past slots cannot be booked');
    if (start.getTime() > now.getTime() + s.bookingHorizonDays * 86_400_000) {
      throw new BadRequestException(`Slots can only be booked up to ${s.bookingHorizonDays} days ahead`);
    }
    const end = slotEnd(start, s);

    const lockKey = `lock:slot:${machineId}:${start.toISOString()}`;
    const token = await this.redis.acquire(lockKey, 10_000);
    if (!token) {
      throw new SlotTakenException('Another student is booking this slot right now. Please try again.');
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Machine" WHERE id = ${machineId} FOR UPDATE`;
        const machine = await tx.machine.findUnique({ where: { id: machineId } });
        if (!machine) throw new NotFoundException('Machine not found');

        const windows = await tx.maintenanceRecord.findMany({
          where: { machineId, startsAt: { lt: end }, OR: [{ endsAt: null }, { endsAt: { gt: start } }] },
        });
        if (isMachineBlocked(machine.status, windows, start, end)) {
          throw new UnprocessableEntityException('This machine is under maintenance or out of service for that slot');
        }

        const activeCount = await tx.booking.count({
          where: { userId, status: { in: ACTIVE_STATUSES }, endsAt: { gt: now } },
        });
        if (activeCount >= s.maxActiveBookings) {
          throw new UnprocessableEntityException(`You can have at most ${s.maxActiveBookings} active bookings`);
        }

        const mine = await tx.booking.findFirst({
          where: { userId, status: { in: ACTIVE_STATUSES }, startsAt: { lt: end }, endsAt: { gt: start } },
        });
        if (mine) throw new ConflictException('You already have a booking at this time');

        const taken = await tx.booking.findFirst({
          where: { machineId, status: { in: ACTIVE_STATUSES }, startsAt: { lt: end }, endsAt: { gt: start } },
        });
        if (taken) throw new SlotTakenException('This slot is already booked');

        return tx.booking.create({
          data: { userId, machineId, startsAt: start, endsAt: end },
          include: BOOKING_INCLUDE,
        });
      }, { maxWait: 10_000, timeout: 15_000 });
    } catch (e) {
      throw this.mapDbError(e);
    } finally {
      await this.redis.release(lockKey, token);
    }
  }

  /** Translates PostgreSQL exclusion/unique violations into clean HTTP conflicts. */
  private mapDbError(e: unknown): unknown {
    if (e instanceof HttpException) return e;
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes('booking_no_user_overlap')) return new ConflictException('You already have a booking at this time');
    if (msg.includes('booking_no_machine_overlap') || msg.includes('23P01') || msg.includes('exclusion constraint')) {
      return new SlotTakenException('This slot has just been booked by someone else');
    }
    return e;
  }

  // ------------------------------------------------------------------ read

  async getOne(userId: string, role: Role, id: string) {
    const b = await this.prisma.booking.findUnique({ where: { id }, include: BOOKING_INCLUDE });
    if (!b || (role !== 'ADMIN' && b.userId !== userId)) throw new NotFoundException('Booking not found');
    return { ...b, checkInWindow: checkInWindow(b.startsAt, getSettings()) };
  }

  mineUpcoming(userId: string) {
    return this.prisma.booking.findMany({
      where: { userId, status: { in: ACTIVE_STATUSES }, endsAt: { gt: new Date() } },
      orderBy: { startsAt: 'asc' },
      include: BOOKING_INCLUDE,
    });
  }

  mineHistory(userId: string) {
    return this.prisma.booking.findMany({
      where: {
        userId,
        OR: [{ status: { in: FINISHED_STATUSES } }, { endsAt: { lte: new Date() } }],
      },
      orderBy: { startsAt: 'desc' },
      take: 100,
      include: BOOKING_INCLUDE,
    });
  }

  async adminList(q: { status?: BookingStatus; machineId?: string; date?: string; page?: string; pageSize?: string }) {
    const s = getSettings();
    const take = Math.min(Math.max(parseInt(q.pageSize ?? '25', 10) || 25, 1), 100);
    const skip = (Math.max(parseInt(q.page ?? '1', 10) || 1, 1) - 1) * take;
    const where: Prisma.BookingWhereInput = {};
    if (q.status) where.status = q.status;
    if (q.machineId) where.machineId = q.machineId;
    if (q.date && /^\d{4}-\d{2}-\d{2}$/.test(q.date)) {
      const from = localDayStart(q.date, s);
      where.startsAt = { gte: from, lt: new Date(from.getTime() + 86_400_000) };
    }
    const [items, total] = await Promise.all([
      this.prisma.booking.findMany({ where, skip, take, orderBy: { startsAt: 'desc' }, include: BOOKING_INCLUDE }),
      this.prisma.booking.count({ where }),
    ]);
    return { items, total, page: Math.floor(skip / take) + 1, pageSize: take };
  }

  // ------------------------------------------------------------------ cancel

  async cancel(userId: string, role: Role, id: string) {
    const b = await this.prisma.booking.findUnique({ where: { id }, include: BOOKING_INCLUDE });
    if (!b || (role !== 'ADMIN' && b.userId !== userId)) throw new NotFoundException('Booking not found');
    if (b.status !== 'CONFIRMED') throw new ConflictException(`A booking that is ${b.status} cannot be cancelled`);

    // Conditional update: two simultaneous cancels cannot both "win"
    const res = await this.prisma.booking.updateMany({
      where: { id, status: 'CONFIRMED' },
      data: { status: 'CANCELLED', cancelledAt: new Date() },
    });
    if (res.count === 0) throw new ConflictException('Booking was already changed');

    const s = getSettings();
    const byAdmin = role === 'ADMIN' && b.userId !== userId;
    await this.notifications.notify(
      b.userId,
      'BOOKING_CANCELLED',
      'Booking cancelled',
      `${b.machine.name} on ${formatSlot(b.startsAt, s)} was cancelled${byAdmin ? ' by an administrator' : ''}.`,
    );
    await this.promoteWaitlist(b.machineId, b.startsAt);
    return this.prisma.booking.findUniqueOrThrow({ where: { id }, include: BOOKING_INCLUDE });
  }

  /** Cancels every active booking overlapping a window (used when a machine goes into maintenance). */
  async cancelBookingsInWindow(machineId: string, from: Date, to: Date | null, reason: string): Promise<number> {
    const s = getSettings();
    const victims = await this.prisma.booking.findMany({
      where: {
        machineId,
        status: 'CONFIRMED',
        endsAt: { gt: from },
        ...(to ? { startsAt: { lt: to } } : {}),
      },
      include: BOOKING_INCLUDE,
    });
    let cancelled = 0;
    for (const b of victims) {
      const r = await this.prisma.booking.updateMany({
        where: { id: b.id, status: 'CONFIRMED' },
        data: { status: 'CANCELLED', cancelledAt: new Date() },
      });
      if (r.count === 1) {
        cancelled++;
        await this.notifications.notify(
          b.userId,
          'BOOKING_CANCELLED',
          'Booking cancelled',
          `${b.machine.name} on ${formatSlot(b.startsAt, s)} was cancelled: ${reason}.`,
        );
      }
    }
    await this.prisma.waitlistEntry.updateMany({
      where: { machineId, status: 'WAITING', startsAt: { gte: new Date(from.getTime() - 86_400_000), ...(to ? { lt: to } : {}) } },
      data: { status: 'EXPIRED' },
    });
    return cancelled;
  }

  // ------------------------------------------------------------------ check-in

  async checkIn(userId: string, id: string) {
    const b = await this.prisma.booking.findUnique({ where: { id }, include: BOOKING_INCLUDE });
    if (!b || b.userId !== userId) throw new NotFoundException('Booking not found');
    if (b.status !== 'CONFIRMED') throw new ConflictException(`A booking that is ${b.status} cannot be checked in`);

    const s = getSettings();
    const { opensAt, closesAt } = checkInWindow(b.startsAt, s);
    const now = new Date();
    if (now < opensAt) throw new BadRequestException(`Check-in opens at ${formatSlot(opensAt, s)}`);
    if (now > closesAt) throw new ConflictException('The check-in grace period has expired');

    const res = await this.prisma.booking.updateMany({
      where: { id, status: 'CONFIRMED' },
      data: { status: 'CHECKED_IN', checkedInAt: now },
    });
    if (res.count === 0) throw new ConflictException('Booking was already changed');
    return this.prisma.booking.findUniqueOrThrow({ where: { id }, include: BOOKING_INCLUDE });
  }

  // ------------------------------------------------------------------ waiting-list promotion

  /**
   * Gives a freed slot to the first student on the waiting list (FIFO).
   * Goes through the same createBooking() engine, so all rules and locks still apply.
   * Students who can no longer take the slot (limit reached, overlap, ...) are expired and the next one is tried.
   */
  async promoteWaitlist(machineId: string, startsAt: Date): Promise<void> {
    if (startsAt.getTime() <= Date.now()) {
      await this.prisma.waitlistEntry.updateMany({
        where: { machineId, startsAt, status: 'WAITING' },
        data: { status: 'EXPIRED' },
      });
      return;
    }
    const s = getSettings();
    for (let i = 0; i < 25; i++) {
      const entry = await this.prisma.waitlistEntry.findFirst({
        where: { machineId, startsAt, status: 'WAITING' },
        orderBy: { createdAt: 'asc' },
      });
      if (!entry) return;
      try {
        const booking = await this.createBooking(entry.userId, machineId, startsAt);
        await this.prisma.waitlistEntry.update({ where: { id: entry.id }, data: { status: 'PROMOTED' } });
        await this.notifications.notify(
          entry.userId,
          'WAITLIST_PROMOTED',
          'A slot opened up for you!',
          `You got ${booking.machine.name} on ${formatSlot(booking.startsAt, s)} from the waiting list.`,
        );
        return;
      } catch (e) {
        if (e instanceof SlotTakenException) return; // someone else took it; remaining waiters keep waiting
        this.logger.log(`Waitlist entry ${entry.id} could not be promoted: ${(e as Error).message}`);
        await this.prisma.waitlistEntry.update({ where: { id: entry.id }, data: { status: 'EXPIRED' } });
      }
    }
  }
}
