import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AuthUser } from '../common/auth.types';
import { CurrentUser } from '../common/decorators';
import { localDateString } from '../common/time.util';
import { getSettings } from '../config/settings';
import { SlotsService } from './slots.service';

@ApiTags('Slots')
@ApiBearerAuth()
@Controller()
export class SlotsController {
  constructor(private service: SlotsService) {}

  @ApiQuery({ name: 'date', required: false, example: '2026-11-05' })
  @Get('machines/:id/slots')
  forMachine(@Param('id') id: string, @CurrentUser() user: AuthUser, @Query('date') date?: string) {
    return this.service.getSlots(id, date ?? localDateString(new Date(), getSettings()), user.id);
  }

  @ApiQuery({ name: 'date', required: false, example: '2026-11-05' })
  @Get('slots')
  all(@CurrentUser() user: AuthUser, @Query('date') date?: string) {
    return this.service.getAllMachinesSlots(date ?? localDateString(new Date(), getSettings()), user.id);
  }

  @Get('slots/recommended')
  recommended(@CurrentUser() user: AuthUser, @Query('date') date?: string, @Query('machineId') machineId?: string) {
    return this.service.recommend(date, machineId, user.id);
  }
}
