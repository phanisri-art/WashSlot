import { isMachineBlocked } from './maintenance.util';

const t = (iso: string) => new Date(iso);

describe('isMachineBlocked', () => {
  const start = t('2026-11-05T10:00:00Z');
  const end = t('2026-11-05T11:00:00Z');

  it('blocks MAINTENANCE and OUT_OF_SERVICE machines', () => {
    expect(isMachineBlocked('MAINTENANCE', [], start, end)).toBe(true);
    expect(isMachineBlocked('OUT_OF_SERVICE', [], start, end)).toBe(true);
    expect(isMachineBlocked('AVAILABLE', [], start, end)).toBe(false);
    expect(isMachineBlocked('IN_USE', [], start, end)).toBe(false);
  });

  it('blocks slots overlapping a scheduled maintenance window', () => {
    const w = [{ startsAt: t('2026-11-05T10:30:00Z'), endsAt: t('2026-11-05T12:00:00Z') }];
    expect(isMachineBlocked('AVAILABLE', w, start, end)).toBe(true);
  });

  it('does not block slots that merely touch the window edge', () => {
    const w = [{ startsAt: t('2026-11-05T11:00:00Z'), endsAt: t('2026-11-05T12:00:00Z') }];
    expect(isMachineBlocked('AVAILABLE', w, start, end)).toBe(false);
  });

  it('treats an open-ended window as blocking everything after it starts', () => {
    const w = [{ startsAt: t('2026-11-05T09:00:00Z'), endsAt: null }];
    expect(isMachineBlocked('AVAILABLE', w, start, end)).toBe(true);
  });
});
