import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { BookingLifecycleService } from '../src/bookings/booking-lifecycle.service';
import { slotEnd } from '../src/common/time.util';
import { getSettings } from '../src/config/settings';
import { PrismaService } from '../src/prisma/prisma.service';
import { book, bearer, createApp, registerStudent, resetDb, seedMachines, tomorrowSlots } from './helpers';

describe('Waiting list, check-in and no-show (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let lifecycle: BookingLifecycleService;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createApp();
    prisma = app.get(PrismaService);
    lifecycle = app.get(BookingLifecycleService);
  });
  afterAll(async () => app.close());
  beforeEach(() => resetDb(prisma));

  const join = (token: string, machineId: string, start: Date) =>
    http().post('/api/v1/waitlist').set(bearer(token)).send({ machineId, startsAt: start.toISOString() });

  it('waiting list: join, position, duplicate guard, leave', async () => {
    const [m1] = await seedMachines(prisma);
    const a = await registerStudent(app, 1);
    const b = await registerStudent(app, 2);
    const c = await registerStudent(app, 3);
    const start = tomorrowSlots()[4];

    await join(b.token, m1.id, start).expect(400); // slot is free: book it instead
    await book(app, a.token, m1.id, start).expect(201);
    await join(a.token, m1.id, start).expect(409); // holder cannot wait for own slot

    const jb = await join(b.token, m1.id, start).expect(201);
    expect(jb.body.position).toBe(1);
    await join(b.token, m1.id, start).expect(409);
    const jc = await join(c.token, m1.id, start).expect(201);
    expect(jc.body.position).toBe(2);

    const mine = await http().get('/api/v1/waitlist/mine').set(bearer(b.token)).expect(200);
    expect(mine.body).toHaveLength(1);
    await http().delete(`/api/v1/waitlist/${jc.body.id}`).set(bearer(b.token)).expect(404); // not yours
    await http().delete(`/api/v1/waitlist/${jc.body.id}`).set(bearer(c.token)).expect(200);
  });

  it('cancelling promotes the first waiter, FIFO, and notifies them', async () => {
    const [m1] = await seedMachines(prisma);
    const a = await registerStudent(app, 1);
    const b = await registerStudent(app, 2);
    const c = await registerStudent(app, 3);
    const start = tomorrowSlots()[4];
    const booked = await book(app, a.token, m1.id, start).expect(201);
    await join(b.token, m1.id, start).expect(201);
    await join(c.token, m1.id, start).expect(201);

    await http().post(`/api/v1/bookings/${booked.body.id}/cancel`).set(bearer(a.token)).expect(200);

    const bBookings = await http().get('/api/v1/bookings/mine/upcoming').set(bearer(b.token)).expect(200);
    expect(bBookings.body).toHaveLength(1);
    expect(bBookings.body[0].status).toBe('CONFIRMED');
    const cBookings = await http().get('/api/v1/bookings/mine/upcoming').set(bearer(c.token)).expect(200);
    expect(cBookings.body).toHaveLength(0);
    expect(await prisma.waitlistEntry.count({ where: { status: 'PROMOTED' } })).toBe(1);
    expect(await prisma.waitlistEntry.count({ where: { status: 'WAITING' } })).toBe(1);

    const notes = await http().get('/api/v1/notifications').set(bearer(b.token)).expect(200);
    expect(notes.body.some((n: any) => n.type === 'WAITLIST_PROMOTED')).toBe(true);
    const count = await http().get('/api/v1/notifications/unread-count').set(bearer(b.token)).expect(200);
    expect(count.body.count).toBeGreaterThan(0);
    await http().post('/api/v1/notifications/read-all').set(bearer(b.token)).expect(201);
    const after = await http().get('/api/v1/notifications/unread-count').set(bearer(b.token)).expect(200);
    expect(after.body.count).toBe(0);
  });

  it('skips waiters who can no longer take the slot and promotes the next one', async () => {
    const [m1, m2] = await seedMachines(prisma);
    const a = await registerStudent(app, 1);
    const b = await registerStudent(app, 2);
    const c = await registerStudent(app, 3);
    const slots = tomorrowSlots();
    const booked = await book(app, a.token, m1.id, slots[4]).expect(201);
    await join(b.token, m1.id, slots[4]).expect(201);
    await join(c.token, m1.id, slots[4]).expect(201);
    await book(app, b.token, m2.id, slots[4]).expect(201); // b now overlaps -> cannot be promoted

    await http().post(`/api/v1/bookings/${booked.body.id}/cancel`).set(bearer(a.token)).expect(200);
    expect((await http().get('/api/v1/bookings/mine/upcoming').set(bearer(c.token))).body).toHaveLength(1);
    expect(await prisma.waitlistEntry.count({ where: { status: 'EXPIRED' } })).toBe(1);
  });

  it('device tokens can be registered and removed', async () => {
    const a = await registerStudent(app, 1);
    await http().post('/api/v1/notifications/devices').set(bearer(a.token)).send({ token: 'fcm-token-abcdef123456' }).expect(201);
    expect(await prisma.deviceToken.count()).toBe(1);
    await http().delete('/api/v1/notifications/devices/fcm-token-abcdef123456').set(bearer(a.token)).expect(200);
    expect(await prisma.deviceToken.count()).toBe(0);
  });

  describe('check-in & no-show', () => {
    const insert = async (userId: string, machineId: string, startOffsetMin: number, status: 'CONFIRMED' | 'CHECKED_IN' = 'CONFIRMED') => {
      const startsAt = new Date(Date.now() + startOffsetMin * 60_000);
      return prisma.booking.create({
        data: { userId, machineId, startsAt, endsAt: slotEnd(startsAt, getSettings()), status },
      });
    };

    it('rejects check-in before the window opens', async () => {
      const [m1] = await seedMachines(prisma);
      const a = await registerStudent(app, 1);
      const created = await book(app, a.token, m1.id, tomorrowSlots()[4]).expect(201);
      await http().post(`/api/v1/bookings/${created.body.id}/check-in`).set(bearer(a.token)).expect(400);
    });

    it('allows check-in inside the window and marks the machine IN_USE', async () => {
      const [m1] = await seedMachines(prisma);
      const a = await registerStudent(app, 1);
      const b = await insert(a.id, m1.id, -2); // started 2 minutes ago (grace is 10)
      const res = await http().post(`/api/v1/bookings/${b.id}/check-in`).set(bearer(a.token)).expect(200);
      expect(res.body.status).toBe('CHECKED_IN');
      const machine = await http().get(`/api/v1/machines/${m1.id}`).set(bearer(a.token)).expect(200);
      expect(machine.body.effectiveStatus).toBe('IN_USE');
    });

    it('rejects check-in after the grace period', async () => {
      const [m1] = await seedMachines(prisma);
      const a = await registerStudent(app, 1);
      const b = await insert(a.id, m1.id, -30);
      await http().post(`/api/v1/bookings/${b.id}/check-in`).set(bearer(a.token)).expect(409);
    });

    it('sweep marks no-shows, notifies the student and the waiting list', async () => {
      const [m1] = await seedMachines(prisma);
      const a = await registerStudent(app, 1);
      const w = await registerStudent(app, 2);
      const late = await insert(a.id, m1.id, -30);
      await prisma.waitlistEntry.create({ data: { userId: w.id, machineId: m1.id, startsAt: late.startsAt } });

      const r = await lifecycle.runSweep();
      expect(r.noShows).toBe(1);
      expect((await prisma.booking.findUniqueOrThrow({ where: { id: late.id } })).status).toBe('NO_SHOW');
      const mine = await http().get('/api/v1/notifications').set(bearer(a.token)).expect(200);
      expect(mine.body.some((n: any) => n.type === 'NO_SHOW')).toBe(true);
      const theirs = await http().get('/api/v1/notifications').set(bearer(w.token)).expect(200);
      expect(theirs.body.some((n: any) => n.type === 'SLOT_AVAILABLE')).toBe(true);
    });

    it('sweep does not touch checked-in or still-in-grace bookings, completes finished ones and sends reminders', async () => {
      const [m1, m2] = await seedMachines(prisma);
      const a = await registerStudent(app, 1);
      const b = await registerStudent(app, 2);
      const c = await registerStudent(app, 3);
      const inGrace = await insert(a.id, m1.id, -5);
      const finished = await prisma.booking.create({
        data: { userId: b.id, machineId: m2.id, startsAt: new Date(Date.now() - 3 * 3_600_000), endsAt: new Date(Date.now() - 2 * 3_600_000), status: 'CHECKED_IN' },
      });
      const soon = await insert(c.id, m2.id, 10);

      const r = await lifecycle.runSweep();
      expect(r.noShows).toBe(0);
      expect(r.completed).toBe(1);
      expect(r.reminders).toBe(1);
      expect((await prisma.booking.findUniqueOrThrow({ where: { id: inGrace.id } })).status).toBe('CONFIRMED');
      expect((await prisma.booking.findUniqueOrThrow({ where: { id: finished.id } })).status).toBe('COMPLETED');
      expect((await prisma.booking.findUniqueOrThrow({ where: { id: soon.id } })).reminderSentAt).not.toBeNull();
      expect((await lifecycle.runSweep()).reminders).toBe(0); // reminder only once
    });
  });
});
