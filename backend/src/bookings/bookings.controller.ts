import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { BookingStatus } from '@prisma/client';
import { AuthUser } from '../common/auth.types';
import { CurrentUser, Roles } from '../common/decorators';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/booking.dto';

@ApiTags('Bookings')
@ApiBearerAuth()
@Controller('bookings')
export class BookingsController {
  constructor(private service: BookingsService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateBookingDto) {
    return this.service.create(user.id, dto);
  }

  @Get('mine/upcoming')
  upcoming(@CurrentUser() user: AuthUser) {
    return this.service.mineUpcoming(user.id);
  }

  @Get('mine/history')
  history(@CurrentUser() user: AuthUser) {
    return this.service.mineHistory(user.id);
  }

  @Get(':id')
  getOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.getOne(user.id, user.role, id);
  }

  @HttpCode(200)
  @Post(':id/cancel')
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.cancel(user.id, user.role, id);
  }

  @HttpCode(200)
  @Post(':id/check-in')
  checkIn(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.checkIn(user.id, id);
  }
}

@ApiTags('Admin - Bookings')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/bookings')
export class AdminBookingsController {
  constructor(private service: BookingsService) {}

  @Get()
  list(
    @Query('status') status?: BookingStatus,
    @Query('machineId') machineId?: string,
    @Query('date') date?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.service.adminList({ status, machineId, date, page, pageSize });
  }

  @HttpCode(200)
  @Post(':id/cancel')
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.cancel(user.id, user.role, id);
  }
}
