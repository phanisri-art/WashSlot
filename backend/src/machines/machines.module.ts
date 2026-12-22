import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module';
import { MachinesController } from './machines.controller';
import { MachinesService } from './machines.service';

@Module({ imports: [BookingsModule], controllers: [MachinesController], providers: [MachinesService] })
export class MachinesModule {}
