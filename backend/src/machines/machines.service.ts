
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Machine, MachineStatus } from '@prisma/client';

import {
  BookingsService,
  ACTIVE_STATUSES,
} from '../bookings/bookings.service';

import { PrismaService } from '../prisma/prisma.service';

import {
  CreateMachineDto,
  ScheduleMaintenanceDto,
  SetMachineStatusDto,
  UpdateMachineDto,
} from './dto/machine.dto';

import {
  addDays,
  generateSlotStarts,
  isValidDateString,
  localDayStart,
  slotEnd,
} from '../common/time.util';

import { isMachineBlocked } from '../common/maintenance.util';
import { getSettings } from '../config/settings';

const DOWN: MachineStatus[] = ['MAINTENANCE', 'OUT_OF_SERVICE'];

@Injectable()
export class MachinesService {
  constructor(
    private prisma: PrismaService,
    private bookings: BookingsService,
  ) {}

  /** Adds effective machine status and current usage information. */
  private async decorate(machines: Machine[]) {
    if (machines.length === 0) return [];

    const now = new Date();
    const ids = machines.map((m) => m.id);

    const [running, windows] = await Promise.all([
      this.prisma.booking.findMany({
        where: {
          machineId: { in: ids },
          status: 'CHECKED_IN',
          startsAt: { lte: now },
          endsAt: { gt: now },
        },
        select: {
          machineId: true,
          endsAt: true,
        },
      }),

      this.prisma.maintenanceRecord.findMany({
        where: {
          machineId: { in: ids },
          startsAt: { lte: now },
          OR: [
            { endsAt: null },
            { endsAt: { gt: now } },
          ],
        },
        select: {
          machineId: true,
        },
      }),
    ]);

    const inUse = new Map(
      running.map((r) => [r.machineId, r.endsAt]),
    );

    const maint = new Set(
      windows.map((w) => w.machineId),
    );

    return machines.map((m) => {
      let effectiveStatus: MachineStatus = m.status;

      if (m.status === 'AVAILABLE' || m.status === 'IN_USE') {
        if (maint.has(m.id)) {
          effectiveStatus = 'MAINTENANCE';
        } else if (inUse.has(m.id)) {
          effectiveStatus = 'IN_USE';
        } else {
          effectiveStatus = 'AVAILABLE';
        }
      }

      return {
        ...m,
        effectiveStatus,
        inUseUntil: inUse.get(m.id) ?? null,
      };
    });
  }

  async list() {
    return this.decorate(
      await this.prisma.machine.findMany({
        orderBy: { name: 'asc' },
      }),
    );
  }

  /** Returns individual slot availability for a machine on a selected hostel-local date. */
  async availability(id: string, date: string) {
    if (!isValidDateString(date)) {
      throw new BadRequestException(
        'Invalid date. Use YYYY-MM-DD.',
      );
    }

    const s = getSettings();

    const machine = await this.prisma.machine.findUnique({
      where: { id },
    });

    if (!machine) {
      throw new NotFoundException('Machine not found');
    }

    const dayStart = localDayStart(date, s);
    const dayEnd = localDayStart(addDays(date, 1), s);

    const [bookings, windows] = await Promise.all([
      this.prisma.booking.findMany({
        where: {
          machineId: id,
          status: { in: ACTIVE_STATUSES },
          startsAt: { lt: dayEnd },
          endsAt: { gt: dayStart },
        },
        select: {
          startsAt: true,
          endsAt: true,
        },
      }),

      this.prisma.maintenanceRecord.findMany({
        where: {
          machineId: id,
          startsAt: { lt: dayEnd },
          OR: [
            { endsAt: null },
            { endsAt: { gt: dayStart } },
          ],
        },
        select: {
          startsAt: true,
          endsAt: true,
        },
      }),
    ]);

    const now = new Date();
    const latestBookingTime =
      now.getTime() + s.bookingHorizonDays * 86_400_000;

    const slots = generateSlotStarts(date, s).map((start) => {
      const end = slotEnd(start, s);

      let status: string;

      if (start.getTime() <= now.getTime()) {
        status = 'PAST';
      } else if (start.getTime() > latestBookingTime) {
        status = 'OUT_OF_HORIZON';
      } else if (
        isMachineBlocked(machine.status, windows, start, end)
      ) {
        status = 'MAINTENANCE';
      } else if (
        bookings.some(
          (booking) =>
            booking.startsAt < end &&
            booking.endsAt > start,
        )
      ) {
        status = 'BOOKED';
      } else {
        status = 'AVAILABLE';
      }

      return {
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
        status,
        available: status === 'AVAILABLE',
      };
    });

    return {
      machine: {
        id: machine.id,
        name: machine.name,
        location: machine.location,
        status: machine.status,
      },
      date,
      slots,
    };
  }

  async get(id: string) {
    const m = await this.prisma.machine.findUnique({
      where: { id },
    });

    if (!m) {
      throw new NotFoundException('Machine not found');
    }

    return (await this.decorate([m]))[0];
  }

  async create(dto: CreateMachineDto) {
    const m = await this.prisma.machine.create({
      data: {
        name: dto.name.trim(),
        location: dto.location?.trim(),
      },
    });

    return (await this.decorate([m]))[0];
  }

  async update(id: string, dto: UpdateMachineDto) {
    await this.get(id);

    const m = await this.prisma.machine.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        location: dto.location?.trim(),
      },
    });

    return (await this.decorate([m]))[0];
  }

  async setStatus(id: string, dto: SetMachineStatusDto) {
    const machine = await this.prisma.machine.findUnique({
      where: { id },
    });

    if (!machine) {
      throw new NotFoundException('Machine not found');
    }

    const now = new Date();
    const goingDown = DOWN.includes(dto.status);
    const wasDown = DOWN.includes(machine.status);

    await this.prisma.$transaction(async (tx) => {
      await tx.machine.update({
        where: { id },
        data: { status: dto.status },
      });

      if (goingDown && !wasDown) {
        await tx.maintenanceRecord.create({
          data: {
            machineId: id,
            reason: dto.reason?.trim() || `Marked ${dto.status}`,
            startsAt: now,
          },
        });
      }

      if (!goingDown) {
        await tx.maintenanceRecord.updateMany({
          where: {
            machineId: id,
            endsAt: null,
          },
          data: { endsAt: now },
        });
      }
    });

    let cancelledBookings = 0;

    if (goingDown && !wasDown) {
      cancelledBookings =
        await this.bookings.cancelBookingsInWindow(
          id,
          now,
          null,
          'the machine is out of service',
        );
    }

    return {
      ...(await this.get(id)),
      cancelledBookings,
    };
  }

  async scheduleMaintenance(
    id: string,
    dto: ScheduleMaintenanceDto,
  ) {
    await this.get(id);

    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);

    if (endsAt <= startsAt) {
      throw new BadRequestException(
        'endsAt must be after startsAt',
      );
    }

    const record = await this.prisma.maintenanceRecord.create({
      data: {
        machineId: id,
        reason: dto.reason.trim(),
        startsAt,
        endsAt,
      },
    });

    const cancelledBookings =
      await this.bookings.cancelBookingsInWindow(
        id,
        startsAt,
        endsAt,
        'scheduled maintenance',
      );

    return {
      ...record,
      cancelledBookings,
    };
  }

  async maintenanceHistory(id: string) {
    await this.get(id);

    return this.prisma.maintenanceRecord.findMany({
      where: { machineId: id },
      orderBy: { startsAt: 'desc' },
      take: 50,
    });
  }
}
