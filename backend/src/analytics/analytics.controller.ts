import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators';
import { AnalyticsService } from './analytics.service';

@ApiTags('Admin - Analytics')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/analytics')
export class AnalyticsController {
  constructor(private service: AnalyticsService) {}

  @Get('summary')
  summary() {
    return this.service.summary();
  }

  @Get('daily')
  daily(@Query('days') days?: string) {
    return this.service.daily(Number(days));
  }

  @Get('peak-hours')
  peak(@Query('days') days?: string) {
    return this.service.peakHours(Number(days));
  }

  @Get('utilization')
  utilization(@Query('days') days?: string) {
    return this.service.utilization(Number(days));
  }
}
