import { MachineStatus } from '@prisma/client';

export interface MaintenanceWindow {
  startsAt: Date;
  endsAt: Date | null;
}

/** True when a machine cannot be used for the slot [start, end). */
export function isMachineBlocked(
  status: MachineStatus,
  windows: MaintenanceWindow[],
  start: Date,
  end: Date,
): boolean {
  if (status === 'MAINTENANCE' || status === 'OUT_OF_SERVICE') return true;
  return windows.some(
    (w) => w.startsAt.getTime() < end.getTime() && (w.endsAt === null || w.endsAt.getTime() > start.getTime()),
  );
}
