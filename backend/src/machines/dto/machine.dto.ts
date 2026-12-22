import { IsEnum, IsISO8601, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { MachineStatus } from '@prisma/client';

export class CreateMachineDto {
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  location?: string;
}

export class UpdateMachineDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  location?: string;
}

export class SetMachineStatusDto {
  @IsEnum(MachineStatus)
  status!: MachineStatus;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}

export class ScheduleMaintenanceDto {
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;

  @IsISO8601()
  startsAt!: string;

  @IsISO8601()
  endsAt!: string;
}
