import { Module } from '@nestjs/common';
import { BookingLifecycleService } from './booking-lifecycle.service';
import { AdminBookingsController, BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';

@Module({
  controllers: [BookingsController, AdminBookingsController],
  providers: [BookingsService, BookingLifecycleService],
  exports: [BookingsService, BookingLifecycleService],
})
export class BookingsModule {}
