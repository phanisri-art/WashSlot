import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators';
import { getSettings } from '../config/settings';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

@ApiTags('System')
@Controller()
export class HealthController {
  constructor(private prisma: PrismaService, private redis: RedisService) {}

  @Public()
  @Get('health')
  async health() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok', database: 'up', redis: this.redis.enabled ? ((await this.redis.ping()) ? 'up' : 'down') : 'disabled' };
  }

  /** Public booking rules so clients can render grace periods, slot length, limits. */
  @Public()
  @Get('config')
  config() {
    const s = getSettings();
    return {
      slotMinutes: s.slotMinutes,
      dayStartHour: s.dayStartHour,
      dayEndHour: s.dayEndHour,
      checkinGraceMinutes: s.checkinGraceMinutes,
      checkinEarlyMinutes: s.checkinEarlyMinutes,
      maxActiveBookings: s.maxActiveBookings,
      bookingHorizonDays: s.bookingHorizonDays,
      timezoneOffsetMinutes: s.tzOffsetMinutes,
    };
  }
}
