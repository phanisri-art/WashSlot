import { IsISO8601, IsNotEmpty, IsString } from 'class-validator';

export class JoinWaitlistDto {
  @IsString()
  @IsNotEmpty()
  machineId!: string;

  @IsISO8601()
  startsAt!: string;
}
