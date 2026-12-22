import { rankSlots } from './recommend.util';

describe('rankSlots', () => {
  const c = (h: number, count: number) => ({ machineId: 'm', startsAt: new Date(Date.UTC(2026, 10, 5, h)), historicalCount: count });

  it('puts the quietest slots first and breaks ties by earliest time', () => {
    const ranked = rankSlots([c(10, 5), c(8, 1), c(9, 1), c(7, 3)], 3);
    expect(ranked.map((r) => r.startsAt.getUTCHours())).toEqual([8, 9, 7]);
  });

  it('respects the limit and does not mutate the input', () => {
    const input = [c(10, 5), c(8, 1)];
    expect(rankSlots(input, 1)).toHaveLength(1);
    expect(input[0].startsAt.getUTCHours()).toBe(10);
  });
});
