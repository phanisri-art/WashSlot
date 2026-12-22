import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { bearer, createAdmin, createApp, registerStudent, resetDb } from './helpers';

describe('Auth & authorization (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createApp();
    prisma = app.get(PrismaService);
  });
  afterAll(async () => app.close());
  beforeEach(() => resetDb(prisma));

  it('registers a student and returns tokens without leaking the password hash', async () => {
    const res = await http().post('/api/v1/auth/register').send({ email: 'A@Test.dev', name: 'Asha', password: 'Passw0rd123' }).expect(201);
    expect(res.body.accessToken).toBeDefined();
    expect(res.body.refreshToken).toBeDefined();
    expect(res.body.user.role).toBe('STUDENT');
    expect(res.body.user.email).toBe('a@test.dev');
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
    const stored = await prisma.user.findUnique({ where: { email: 'a@test.dev' } });
    expect(stored?.passwordHash).not.toBe('Passw0rd123'); // hashed
  });

  it('rejects duplicate emails, weak passwords and attempts to set a role', async () => {
    await registerStudent(app, 1);
    await http().post('/api/v1/auth/register').send({ email: 'student1@test.dev', name: 'X Y', password: 'Passw0rd123' }).expect(409);
    await http().post('/api/v1/auth/register').send({ email: 'n@test.dev', name: 'N N', password: 'short' }).expect(400);
    await http().post('/api/v1/auth/register').send({ email: 'n@test.dev', name: 'N N', password: 'Passw0rd123', role: 'ADMIN' }).expect(400);
  });

  it('logs in with correct credentials only', async () => {
    await registerStudent(app, 1);
    await http().post('/api/v1/auth/login').send({ email: 'student1@test.dev', password: 'Passw0rd123' }).expect(200);
    await http().post('/api/v1/auth/login').send({ email: 'student1@test.dev', password: 'wrong-pass1' }).expect(401);
    await http().post('/api/v1/auth/login').send({ email: 'nobody@test.dev', password: 'Passw0rd123' }).expect(401);
  });

  it('protects routes and returns the current user', async () => {
    const s = await registerStudent(app, 1);
    await http().get('/api/v1/auth/me').expect(401);
    const me = await http().get('/api/v1/auth/me').set(bearer(s.token)).expect(200);
    expect(me.body.email).toBe(s.email);
  });

  it('rotates refresh tokens: the old one stops working', async () => {
    const s = await registerStudent(app, 1);
    const r1 = await http().post('/api/v1/auth/refresh').send({ refreshToken: s.refreshToken }).expect(200);
    expect(r1.body.refreshToken).not.toBe(s.refreshToken);
    await http().post('/api/v1/auth/refresh').send({ refreshToken: s.refreshToken }).expect(401);
    await http().post('/api/v1/auth/refresh').send({ refreshToken: r1.body.refreshToken }).expect(200);
  });

  it('logout invalidates the refresh token', async () => {
    const s = await registerStudent(app, 1);
    await http().post('/api/v1/auth/logout').set(bearer(s.token)).expect(200);
    await http().post('/api/v1/auth/refresh').send({ refreshToken: s.refreshToken }).expect(401);
  });

  it('enforces roles: students get 403 on admin routes, admins get 200', async () => {
    const student = await registerStudent(app, 1);
    const admin = await createAdmin(app, prisma);
    for (const path of ['/api/v1/admin/users', '/api/v1/admin/bookings', '/api/v1/admin/analytics/summary']) {
      await http().get(path).set(bearer(student.token)).expect(403);
      await http().get(path).set(bearer(admin.token)).expect(200);
    }
    await http().post('/api/v1/machines').set(bearer(student.token)).send({ name: 'Sneaky' }).expect(403);
  });

  it('health and public config are reachable without a token', async () => {
    await http().get('/api/v1/health').expect(200);
    const cfg = await http().get('/api/v1/config').expect(200);
    expect(cfg.body.slotMinutes).toBe(60);
  });
});
