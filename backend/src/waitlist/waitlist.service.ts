import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ACTIVE_STATUSES, BookingsService } from '../bookings/bookings.service';
import { isMachineBlocked } from '../common/maintenance.util';
import { isOnSlotGrid, slotEnd } from '../common/time.util';
import { getSettings } from '../config/settings';
import { PrismaService } from '../prisma/prisma.service';
import { JoinWaitlistDto } from './dto/waitlist.dto';

@Injectable()
export class WaitlistService {
  constructor(private prisma: PrismaService, private bookings: BookingsService) {}

  async join(userId: string, dto: JoinWaitlistDto) {
    const s = getSettings();
    const start = new Date(dto.startsAt);
    if (!isOnSlotGrid(start, s)) throw new BadRequestException('startsAt must be the start of a valid slot');
    if (start.getTime() <= Date.now()) throw new BadRequestException('Past slots cannot be waited for');
    const end = slotEnd(start, s);

    const machine = await this.prisma.machine.findUnique({ where: { id: dto.machineId } });
    if (!machine) throw new NotFoundException('Machine not found');
    const windows = await this.prisma.maintenanceRecord.findMany({
      where: { machineId: machine.id, startsAt: { lt: end }, OR: [{ endsAt: null }, { endsAt: { gt: start } }] },
    });
    if (isMachineBlocked(machine.status, windows, start, end)) {
      throw new UnprocessableEntityException('This machine is under maintenance for that slot');
    }

    const holder = await this.prisma.booking.findFirst({
      where: { machineId: machine.id, status: { in: ACTIVE_STATUSES }, startsAt: start },
    });
    if (!holder) throw new BadRequestException('This slot is free - book it directly instead of joining the waiting list');
    if (holder.userId === userId) throw new ConflictException('You already hold this slot');

    const overlap = await this.prisma.booking.findFirst({
      where: { userId, status: { in: ACTIVE_STATUSES }, startsAt: { lt: end }, endsAt: { gt: start } },
    });
    if (overlap) throw new ConflictException('You already have a booking at that time');

    const existing = await this.prisma.waitlistEntry.findFirst({
      where: { userId, machineId: machine.id, startsAt: start, status: 'WAITING' },
    });
    if (existing) throw new ConflictException('You are already on the waiting list for this slot');

    const entry = await this.prisma.waitlistEntry.create({ data: { userId, machineId: machine.id, startsAt: start } });

    // Race guard: if the slot was released while we were inserting, promote right away.
    const stillHeld = await this.prisma.booking.findFirst({
      where: { machineId: machine.id, status: { in: ACTIVE_STATUSES }, startsAt: start },
      select: { id: true },
    });
    if (!stillHeld) await this.bookings.promoteWaitlist(machine.id, start);

    return this.view(await this.prisma.waitlistEntry.findUniqueOrThrow({ where: { id: entry.id } }));
  }

  async leave(userId: string, id: string) {
    const res = await this.prisma.waitlistEntry.updateMany({
      where: { id, userId, status: 'WAITING' },
      data: { status: 'LEFT' },
    });
    if (res.count === 0) throw new NotFoundException('Waiting-list entry not found');
    return { left: true };
  }

  async mine(userId: string) {
    const entries = await this.prisma.waitlistEntry.findMany({
      where: { userId, status: 'WAITING', startsAt: { gt: new Date() } },
      orderBy: { startsAt: 'asc' },
    });
    return Promise.all(entries.map((e) => this.view(e)));
  }

  private async view(e: { id: string; userId: string; machineId: string; startsAt: Date; status: string; createdAt: Date }) {
    const s = getSettings();
    const [machine, ahead] = await Promise.all([
      this.prisma.machine.findUnique({ where: { id: e.machineId }, select: { id: true, name: true } }),
      this.prisma.waitlistEntry.count({
        where: { machineId: e.machineId, startsAt: e.startsAt, status: 'WAITING', createdAt: { lte: e.createdAt } },
      }),
    ]);
    return { ...e, endsAt: slotEnd(e.startsAt, s), machine, position: Math.max(ahead, 1) };
  }
}
