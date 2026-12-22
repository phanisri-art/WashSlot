// Idempotent development seed. DEVELOPMENT ONLY credentials - never use in production.
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  const adminPw = process.env.SEED_ADMIN_PASSWORD || 'Admin@12345';
  const studentPw = process.env.SEED_STUDENT_PASSWORD || 'Student@12345';

  for (const [name, location] of [
    ['Washing Machine 1', 'Ground floor laundry room'],
    ['Washing Machine 2', 'Ground floor laundry room'],
  ]) {
    await prisma.machine.upsert({
      where: { name },
      update: {},
      create: { name, location, status: 'AVAILABLE' },
    });
  }

  const users = [
    { email: 'admin@washslot.dev', name: 'Hostel Admin', role: 'ADMIN', pw: adminPw, room: null },
    { email: 'student1@washslot.dev', name: 'Asha Rao', role: 'STUDENT', pw: studentPw, room: 'A-101' },
    { email: 'student2@washslot.dev', name: 'Ravi Kumar', role: 'STUDENT', pw: studentPw, room: 'A-102' },
    { email: 'student3@washslot.dev', name: 'Meera Nair', role: 'STUDENT', pw: studentPw, room: 'B-201' },
  ];
  for (const u of users) {
    const passwordHash = await bcrypt.hash(u.pw, 10);
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { email: u.email, name: u.name, role: u.role, roomNumber: u.room, passwordHash },
    });
  }
  console.log('Seed complete: 2 machines, 1 admin, 3 students (DEVELOPMENT ONLY accounts).');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
