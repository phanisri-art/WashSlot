import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser } from '../common/auth.types';
import { CurrentUser } from '../common/decorators';
import { JoinWaitlistDto } from './dto/waitlist.dto';
import { WaitlistService } from './waitlist.service';

@ApiTags('Waiting list')
@ApiBearerAuth()
@Controller('waitlist')
export class WaitlistController {
  constructor(private service: WaitlistService) {}

  @Post()
  join(@CurrentUser() user: AuthUser, @Body() dto: JoinWaitlistDto) {
    return this.service.join(user.id, dto);
  }

  @Get('mine')
  mine(@CurrentUser() user: AuthUser) {
    return this.service.mine(user.id);
  }

  @Delete(':id')
  leave(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.leave(user.id, id);
  }
}
