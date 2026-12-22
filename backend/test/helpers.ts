import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { addDays, generateSlotStarts, localDateString } from '../src/common/time.util';
import { getSettings } from '../src/config/settings';
import { PrismaService } from '../src/prisma/prisma.service';

export async function createApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return app;
}

export async function resetDb(prisma: PrismaService) {
  const [{ current_database }] = await prisma.$queryRaw<{ current_database: string }[]>`SELECT current_database()`;
  if (!current_database.endsWith('_test')) throw new Error(`Refusing to truncate non-test database ${current_database}`);
  await prisma.$executeRawUnsafe(
    'TRUNCATE "Notification","WaitlistEntry","Booking","MaintenanceRecord","DeviceToken","Machine","User" RESTART IDENTITY CASCADE',
  );
}

export async function seedMachines(prisma: PrismaService) {
  const m1 = await prisma.machine.create({ data: { name: 'Machine 1' } });
  const m2 = await prisma.machine.create({ data: { name: 'Machine 2' } });
  return [m1, m2];
}

export interface Session { token: string; refreshToken: string; id: string; email: string }

export async function registerStudent(app: INestApplication, n: number): Promise<Session> {
  const email = `student${n}@test.dev`;
  const res = await request(app.getHttpServer())
    .post('/api/v1/auth/register')
    .send({ email, name: `Student ${n}`, password: 'Passw0rd123' })
    .expect(201);
  return { token: res.body.accessToken, refreshToken: res.body.refreshToken, id: res.body.user.id, email };
}

export async function createAdmin(app: INestApplication, prisma: PrismaService): Promise<Session> {
  const email = 'admin@test.dev';
  await prisma.user.create({
    data: { email, name: 'Admin', role: 'ADMIN', passwordHash: await bcrypt.hash('Admin@12345', 4) },
  });
  const res = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password: 'Admin@12345' }).expect(200);
  return { token: res.body.accessToken, refreshToken: res.body.refreshToken, id: res.body.user.id, email };
}

/** All slot start instants of tomorrow (hostel-local), always in the future and inside the booking horizon. */
export function tomorrowSlots(): Date[] {
  const s = getSettings();
  return generateSlotStarts(addDays(localDateString(new Date(), s), 1), s);
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export function book(app: INestApplication, token: string, machineId: string, start: Date) {
  return request(app.getHttpServer()).post('/api/v1/bookings').set(bearer(token)).send({ machineId, startsAt: start.toISOString() });
}
