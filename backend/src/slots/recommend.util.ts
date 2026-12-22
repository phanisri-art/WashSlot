export interface SlotCandidate {
  machineId: string;
  startsAt: Date;
  /** Historical bookings seen at the same hour of day (last weeks). */
  historicalCount: number;
}

/** Quietest first (fewest historical bookings), then earliest. Pure function, no I/O. */
export function rankSlots(candidates: SlotCandidate[], limit: number): SlotCandidate[] {
  return [...candidates]
    .sort((a, b) => a.historicalCount - b.historicalCount || a.startsAt.getTime() - b.startsAt.getTime())
    .slice(0, limit);
}
