import { IsISO8601, IsNotEmpty, IsString } from 'class-validator';

export class CreateBookingDto {
  @IsString()
  @IsNotEmpty()
  machineId!: string;

  /** Start instant of the slot (ISO-8601). Must be exactly on the configured slot grid. */
  @IsISO8601()
  startsAt!: string;
}
