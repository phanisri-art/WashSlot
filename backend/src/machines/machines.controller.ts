
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';

import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators';

import {
  CreateMachineDto,
  ScheduleMaintenanceDto,
  SetMachineStatusDto,
  UpdateMachineDto,
} from './dto/machine.dto';

import { MachinesService } from './machines.service';

@ApiTags('Machines')
@ApiBearerAuth()
@Controller('machines')
export class MachinesController {
  constructor(private service: MachinesService) {}

  // Get all machines
  @Get()
  list() {
    return this.service.list();
  }

  // Get availability of a machine for a selected date
  @Get(':id/availability')
  availability(
    @Param('id') id: string,
    @Query('date') date: string,
  ) {
    return this.service.availability(id, date);
  }

  // Get one machine by ID
  @Get(':id')
  get(@Param('id') id: string) {
    return this.service.get(id);
  }

  // Admin: Create a machine
  @Roles('ADMIN')
  @Post()
  create(@Body() dto: CreateMachineDto) {
    return this.service.create(dto);
  }

  // Admin: Update machine details
  @Roles('ADMIN')
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateMachineDto,
  ) {
    return this.service.update(id, dto);
  }

  // Admin: Change machine status
  @Roles('ADMIN')
  @Patch(':id/status')
  setStatus(
    @Param('id') id: string,
    @Body() dto: SetMachineStatusDto,
  ) {
    return this.service.setStatus(id, dto);
  }

  // Admin: View machine maintenance history
  @Roles('ADMIN')
  @Get(':id/maintenance')
  maintenance(@Param('id') id: string) {
    return this.service.maintenanceHistory(id);
  }

  // Admin: Schedule machine maintenance
  @Roles('ADMIN')
  @HttpCode(201)
  @Post(':id/maintenance')
  schedule(
    @Param('id') id: string,
    @Body() dto: ScheduleMaintenanceDto,
  ) {
    return this.service.scheduleMaintenance(id, dto);
  }
}
