import { Body, Controller, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators';
import { CreateMachineDto, ScheduleMaintenanceDto, SetMachineStatusDto, UpdateMachineDto } from './dto/machine.dto';
import { MachinesService } from './machines.service';

@ApiTags('Machines')
@ApiBearerAuth()
@Controller('machines')
export class MachinesController {
  constructor(private service: MachinesService) {}

  @Get()
  list() {
    return this.service.list();
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.service.get(id);
  }

  @Roles('ADMIN')
  @Post()
  create(@Body() dto: CreateMachineDto) {
    return this.service.create(dto);
  }

  @Roles('ADMIN')
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateMachineDto) {
    return this.service.update(id, dto);
  }

  @Roles('ADMIN')
  @Patch(':id/status')
  setStatus(@Param('id') id: string, @Body() dto: SetMachineStatusDto) {
    return this.service.setStatus(id, dto);
  }

  @Roles('ADMIN')
  @Get(':id/maintenance')
  maintenance(@Param('id') id: string) {
    return this.service.maintenanceHistory(id);
  }

  @Roles('ADMIN')
  @HttpCode(201)
  @Post(':id/maintenance')
  schedule(@Param('id') id: string, @Body() dto: ScheduleMaintenanceDto) {
    return this.service.scheduleMaintenance(id, dto);
  }
}
