import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { slotEnd } from '../src/common/time.util';
import { getSettings } from '../src/config/settings';
import { PrismaService } from '../src/prisma/prisma.service';
import { book, bearer, createAdmin, createApp, registerStudent, resetDb, seedMachines, tomorrowSlots } from './helpers';

describe('Booking engine (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());
  const dateOf = (d: Date) => d.toISOString();

  beforeAll(async () => {
    app = await createApp();
    prisma = app.get(PrismaService);
  });
  afterAll(async () => app.close());
  beforeEach(() => resetDb(prisma));

  it('lists both machines and all of tomorrow\'s slots as AVAILABLE', async () => {
    const [m1] = await seedMachines(prisma);
    const s = await registerStudent(app, 1);
    const machines = await http().get('/api/v1/machines').set(bearer(s.token)).expect(200);
    expect(machines.body).toHaveLength(2);
    expect(machines.body[0].effectiveStatus).toBe('AVAILABLE');
    const date = tomorrowSlots()[0].toISOString().slice(0, 10);
    // date param is local; derive it from the first slot's local date
    const local = new Date(tomorrowSlots()[0].getTime() + getSettings().tzOffsetMinutes * 60_000).toISOString().slice(0, 10);
    const slots = await http().get(`/api/v1/machines/${m1.id}/slots?date=${local}`).set(bearer(s.token)).expect(200);
    expect(slots.body).toHaveLength(16);
    expect(slots.body.every((x: any) => x.status === 'AVAILABLE')).toBe(true);
    expect(date).toBeDefined();
  });

  it('books a slot, stores it in PostgreSQL and makes it unavailable to others', async () => {
    const [m1] = await seedMachines(prisma);
    const a = await registerStudent(app, 1);
    const b = await registerStudent(app, 2);
    const start = tomorrowSlots()[4];

    const res = await book(app, a.token, m1.id, start).expect(201);
    expect(res.body.status).toBe('CONFIRMED');
    expect(await prisma.booking.count()).toBe(1);

    await book(app, b.token, m1.id, start).expect(409);

    const local = new Date(start.getTime() + getSettings().tzOffsetMinutes * 60_000).toISOString().slice(0, 10);
    const forB = await http().get(`/api/v1/machines/${m1.id}/slots?date=${local}`).set(bearer(b.token)).expect(200);
    const slotB = forB.body.find((x: any) => x.startsAt === dateOf(start));
    expect(slotB.status).toBe('BOOKED');
    expect(slotB.bookedByMe).toBe(false);
    const forA = await http().get(`/api/v1/machines/${m1.id}/slots?date=${local}`).set(bearer(a.token)).expect(200);
    expect(forA.body.find((x: any) => x.startsAt === dateOf(start)).bookedByMe).toBe(true);

    const mine = await http().get('/api/v1/bookings/mine/upcoming').set(bearer(a.token)).expect(200);
    expect(mine.body).toHaveLength(1);
    await http().get(`/api/v1/bookings/${res.body.id}`).set(bearer(a.token)).expect(200);
    await http().get(`/api/v1/bookings/${res.body.id}`).set(bearer(b.token)).expect(404); // not yours
  });

  it('enforces booking rules (past, off-grid, double-booking, limits)', async () => {
    const [m1, m2] = await seedMachines(prisma);
    const a = await registerStudent(app, 1);
    const slots = tomorrowSlots();

    await book(app, a.token, m1.id, new Date(Date.now() - 3_600_000)).expect(400); // past
    await book(app, a.token, m1.id, new Date(slots[4].getTime() + 30 * 60_000)).expect(400); // off-grid
    await book(app, a.token, 'does-not-exist', slots[4]).expect(404);

    await book(app, a.token, m1.id, slots[4]).expect(201);
    await book(app, a.token, m2.id, slots[4]).expect(409); // same student, same time, other machine

    await book(app, a.token, m1.id, slots[5]).expect(201);
    await book(app, a.token, m1.id, slots[6]).expect(422); // MAX_ACTIVE_BOOKINGS_PER_USER = 2
  });

  describe('race conditions', () => {
    it('two students booking the same slot simultaneously: exactly one succeeds', async () => {
      const [m1] = await seedMachines(prisma);
      const a = await registerStudent(app, 1);
      const b = await registerStudent(app, 2);
      const start = tomorrowSlots()[3];

      const [ra, rb] = await Promise.all([book(app, a.token, m1.id, start), book(app, b.token, m1.id, start)]);
      const statuses = [ra.status, rb.status].sort();
      expect(statuses).toEqual([201, 409]);
      expect(await prisma.booking.count({ where: { machineId: m1.id, startsAt: start } })).toBe(1);
    });

    it('12 students hammering the same slot: exactly one booking exists afterwards', async () => {
      const [m1] = await seedMachines(prisma);
      const sessions = [];
      for (let i = 1; i <= 12; i++) sessions.push(await registerStudent(app, i));
      const start = tomorrowSlots()[7];

      const results = await Promise.all(sessions.map((s) => book(app, s.token, m1.id, start)));
      expect(results.filter((r) => r.status === 201)).toHaveLength(1);
      expect(results.filter((r) => r.status === 409)).toHaveLength(11);
      expect(await prisma.booking.count()).toBe(1);
    });

    it('the same student double-submitting is also limited to one booking', async () => {
      const [m1, m2] = await seedMachines(prisma);
      const a = await registerStudent(app, 1);
      const start = tomorrowSlots()[2];
      const results = await Promise.all([book(app, a.token, m1.id, start), book(app, a.token, m2.id, start)]);
      expect(results.filter((r) => r.status === 201)).toHaveLength(1);
      expect(await prisma.booking.count()).toBe(1);
    });

    it('PostgreSQL itself rejects overlapping bookings even when the service layer is bypassed', async () => {
      const [m1] = await seedMachines(prisma);
      const u1 = await prisma.user.create({ data: { email: 'u1@t.dev', name: 'U1', passwordHash: 'x' } });
      const u2 = await prisma.user.create({ data: { email: 'u2@t.dev', name: 'U2', passwordHash: 'x' } });
      const start = tomorrowSlots()[5];
      const end = slotEnd(start, getSettings());

      const attempts = await Promise.allSettled(
        [u1, u2].map((u) => prisma.booking.create({ data: { userId: u.id, machineId: m1.id, startsAt: start, endsAt: end } })),
      );
      expect(attempts.filter((a) => a.status === 'fulfilled')).toHaveLength(1);
      const rejected = attempts.find((a) => a.status === 'rejected') as PromiseRejectedResult;
      expect(String(rejected.reason)).toMatch(/booking_no_machine_overlap|23P01|exclusion/i);
      expect(await prisma.booking.count()).toBe(1);

      // A CANCELLED row does not block the slot (partial constraint)
      await prisma.booking.updateMany({ data: { status: 'CANCELLED' } });
      await expect(
        prisma.booking.create({ data: { userId: u2.id, machineId: m1.id, startsAt: start, endsAt: end } }),
      ).resolves.toBeDefined();
    });
  });

  it('cancelling releases the slot and only the owner (or an admin) can cancel', async () => {
    const [m1] = await seedMachines(prisma);
    const a = await registerStudent(app, 1);
    const b = await registerStudent(app, 2);
    const start = tomorrowSlots()[4];
    const created = await book(app, a.token, m1.id, start).expect(201);

    await http().post(`/api/v1/bookings/${created.body.id}/cancel`).set(bearer(b.token)).expect(404);
    const res = await http().post(`/api/v1/bookings/${created.body.id}/cancel`).set(bearer(a.token)).expect(200);
    expect(res.body.status).toBe('CANCELLED');
    await http().post(`/api/v1/bookings/${created.body.id}/cancel`).set(bearer(a.token)).expect(409); // already cancelled

    await book(app, b.token, m1.id, start).expect(201); // slot is free again
    const history = await http().get('/api/v1/bookings/mine/history').set(bearer(a.token)).expect(200);
    expect(history.body[0].status).toBe('CANCELLED');

    const notes = await http().get('/api/v1/notifications').set(bearer(a.token)).expect(200);
    expect(notes.body.map((n: any) => n.type)).toEqual(expect.arrayContaining(['BOOKING_CONFIRMED', 'BOOKING_CANCELLED']));
  });

  it('admins can cancel any booking', async () => {
    const [m1] = await seedMachines(prisma);
    const a = await registerStudent(app, 1);
    const admin = await createAdmin(app, prisma);
    const created = await book(app, a.token, m1.id, tomorrowSlots()[4]).expect(201);
    const res = await http().post(`/api/v1/admin/bookings/${created.body.id}/cancel`).set(bearer(admin.token)).expect(200);
    expect(res.body.status).toBe('CANCELLED');
  });

  describe('machine maintenance', () => {
    it('blocks bookings, cancels existing ones, and re-opens when the machine is available again', async () => {
      const [m1] = await seedMachines(prisma);
      const a = await registerStudent(app, 1);
      const b = await registerStudent(app, 2);
      const admin = await createAdmin(app, prisma);
      const slots = tomorrowSlots();
      await book(app, a.token, m1.id, slots[4]).expect(201);

      const down = await http()
        .patch(`/api/v1/machines/${m1.id}/status`)
        .set(bearer(admin.token))
        .send({ status: 'MAINTENANCE', reason: 'Drum bearing replacement' })
        .expect(200);
      expect(down.body.cancelledBookings).toBe(1);
      expect(down.body.effectiveStatus).toBe('MAINTENANCE');

      await book(app, b.token, m1.id, slots[6]).expect(422);
      const local = new Date(slots[6].getTime() + getSettings().tzOffsetMinutes * 60_000).toISOString().slice(0, 10);
      const view = await http().get(`/api/v1/machines/${m1.id}/slots?date=${local}`).set(bearer(b.token)).expect(200);
      expect(view.body.find((x: any) => x.startsAt === slots[6].toISOString()).status).toBe('UNAVAILABLE');

      const notes = await http().get('/api/v1/notifications').set(bearer(a.token)).expect(200);
      expect(notes.body.some((n: any) => n.type === 'BOOKING_CANCELLED')).toBe(true);

      await http().patch(`/api/v1/machines/${m1.id}/status`).set(bearer(admin.token)).send({ status: 'AVAILABLE' }).expect(200);
      await book(app, b.token, m1.id, slots[6]).expect(201);

      const history = await http().get(`/api/v1/machines/${m1.id}/maintenance`).set(bearer(admin.token)).expect(200);
      expect(history.body).toHaveLength(1);
      expect(history.body[0].endsAt).not.toBeNull();
    });

    it('scheduled maintenance windows block only the overlapping slots', async () => {
      const [m1] = await seedMachines(prisma);
      const a = await registerStudent(app, 1);
      const admin = await createAdmin(app, prisma);
      const slots = tomorrowSlots();
      await http()
        .post(`/api/v1/machines/${m1.id}/maintenance`)
        .set(bearer(admin.token))
        .send({ reason: 'Descaling', startsAt: slots[4].toISOString(), endsAt: slots[6].toISOString() })
        .expect(201);
      await book(app, a.token, m1.id, slots[4]).expect(422);
      await book(app, a.token, m1.id, slots[5]).expect(422);
      await book(app, a.token, m1.id, slots[6]).expect(201);
    });
  });

  it('admin can create/edit machines and see analytics', async () => {
    const [m1] = await seedMachines(prisma);
    const a = await registerStudent(app, 1);
    const admin = await createAdmin(app, prisma);
    await book(app, a.token, m1.id, tomorrowSlots()[4]).expect(201);

    const created = await http().post('/api/v1/machines').set(bearer(admin.token)).send({ name: 'Machine 3' }).expect(201);
    await http().patch(`/api/v1/machines/${created.body.id}`).set(bearer(admin.token)).send({ location: 'Block B' }).expect(200);

    const summary = await http().get('/api/v1/admin/analytics/summary').set(bearer(admin.token)).expect(200);
    expect(summary.body.totalBookings).toBe(1);
    expect(summary.body.totalMachines).toBe(3);
    expect(summary.body.totalStudents).toBe(1);
    const peak = await http().get('/api/v1/admin/analytics/peak-hours?days=7').set(bearer(admin.token)).expect(200);
    expect(peak.body.length).toBe(16);
    const util = await http().get('/api/v1/admin/analytics/utilization?days=7').set(bearer(admin.token)).expect(200);
    expect(util.body).toHaveLength(3);
    const daily = await http().get('/api/v1/admin/analytics/daily?days=3').set(bearer(admin.token)).expect(200);
    expect(daily.body).toHaveLength(3);
  });

  it('recommends quiet available slots without touching bookings', async () => {
    const [m1] = await seedMachines(prisma);
    const a = await registerStudent(app, 1);
    const local = new Date(tomorrowSlots()[0].getTime() + getSettings().tzOffsetMinutes * 60_000).toISOString().slice(0, 10);
    const res = await http().get(`/api/v1/slots/recommended?date=${local}&machineId=${m1.id}`).set(bearer(a.token)).expect(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(await prisma.booking.count()).toBe(0);
  });
});
