import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { formatSlot } from '../common/time.util';
import { getSettings } from '../config/settings';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { ACTIVE_STATUSES, BOOKING_INCLUDE, BookingsService } from './bookings.service';

export interface SweepResult {
  noShows: number;
  completed: number;
  reminders: number;
  promotions: number;
}

/**
 * Time-driven business rules: no-show release after the grace period, completion,
 * upcoming-slot reminders and orphaned waiting-list repair. Runs every minute;
 * a Redis lock makes sure only one API instance does the work.
 */
@Injectable()
export class BookingLifecycleService {
  private readonly logger = new Logger(BookingLifecycleService.name);

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private notifications: NotificationsService,
    private bookings: BookingsService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async tick() {
    if (process.env.DISABLE_SCHEDULER === 'true') return;
    const token = await this.redis.acquire('lock:lifecycle-sweep', 55_000);
    if (!token) return; // another instance is running it
    try {
      const r = await this.runSweep();
      if (r.noShows || r.completed || r.reminders || r.promotions) this.logger.log(`Sweep: ${JSON.stringify(r)}`);
    } catch (e) {
      this.logger.error(`Sweep failed: ${(e as Error).message}`);
    } finally {
      await this.redis.release('lock:lifecycle-sweep', token);
    }
  }

  /** `now` is injectable so tests can simulate the passage of time. */
  async runSweep(now: Date = new Date()): Promise<SweepResult> {
    const s = getSettings();
    const result: SweepResult = { noShows: 0, completed: 0, reminders: 0, promotions: 0 };

    // 1) No-shows: CONFIRMED and grace period elapsed -> release the slot
    const cutoff = new Date(now.getTime() - s.checkinGraceMinutes * 60_000);
    const late = await this.prisma.booking.findMany({
      where: { status: 'CONFIRMED', startsAt: { lt: cutoff } },
      include: BOOKING_INCLUDE,
    });
    for (const b of late) {
      const r = await this.prisma.booking.updateMany({ where: { id: b.id, status: 'CONFIRMED' }, data: { status: 'NO_SHOW' } });
      if (r.count !== 1) continue;
      result.noShows++;
      await this.notifications.notify(
        b.userId,
        'NO_SHOW',
        'Booking expired',
        `You did not check in within ${s.checkinGraceMinutes} minutes, so ${b.machine.name} (${formatSlot(b.startsAt, s)}) was released.`,
      );
      // The slot already started, so it can't be re-booked; tell waiters the machine is free right now.
      const waiters = await this.prisma.waitlistEntry.findMany({
        where: { machineId: b.machineId, startsAt: b.startsAt, status: 'WAITING' },
      });
      await this.prisma.waitlistEntry.updateMany({
        where: { id: { in: waiters.map((w) => w.id) } },
        data: { status: 'EXPIRED' },
      });
      for (const w of waiters) {
        await this.notifications.notify(
          w.userId,
          'SLOT_AVAILABLE',
          'Machine is free now',
          `${b.machine.name} is free right now (the booking for ${formatSlot(b.startsAt, s)} was a no-show).`,
        );
      }
    }

    // 2) Completion
    const done = await this.prisma.booking.updateMany({
      where: { status: 'CHECKED_IN', endsAt: { lt: now } },
      data: { status: 'COMPLETED' },
    });
    result.completed = done.count;

    // 3) Reminders
    const soon = await this.prisma.booking.findMany({
      where: {
        status: 'CONFIRMED',
        reminderSentAt: null,
        startsAt: { gt: now, lte: new Date(now.getTime() + s.reminderMinutes * 60_000) },
      },
      include: BOOKING_INCLUDE,
    });
    for (const b of soon) {
      const r = await this.prisma.booking.updateMany({ where: { id: b.id, reminderSentAt: null }, data: { reminderSentAt: now } });
      if (r.count !== 1) continue;
      result.reminders++;
      await this.notifications.notify(
        b.userId,
        'REMINDER',
        'Your laundry slot is coming up',
        `${b.machine.name} at ${formatSlot(b.startsAt, s)}. Check in within ${s.checkinGraceMinutes} minutes of the start.`,
      );
    }

    // 4) Waiting-list repair: past entries expire; future entries on a free slot get promoted
    await this.prisma.waitlistEntry.updateMany({
      where: { status: 'WAITING', startsAt: { lte: now } },
      data: { status: 'EXPIRED' },
    });
    const pending = await this.prisma.waitlistEntry.findMany({
      where: { status: 'WAITING', startsAt: { gt: now } },
      distinct: ['machineId', 'startsAt'],
      select: { machineId: true, startsAt: true },
    });
    for (const p of pending) {
      const occupied = await this.prisma.booking.findFirst({
        where: { machineId: p.machineId, startsAt: p.startsAt, status: { in: ACTIVE_STATUSES } },
        select: { id: true },
      });
      if (!occupied) {
        await this.bookings.promoteWaitlist(p.machineId, p.startsAt);
        result.promotions++;
      }
    }
    return result;
  }
}
