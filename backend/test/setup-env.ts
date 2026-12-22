import 'dotenv/config';

// e2e tests TRUNCATE tables, so they must never touch the development database.
const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL is not set (see backend/.env.example)');
if (!/_test(\?|$)/.test(url)) throw new Error('TEST_DATABASE_URL database name must end with "_test"');

process.env.DATABASE_URL = url;
process.env.NODE_ENV = 'test';
process.env.DISABLE_SCHEDULER = 'true';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789abcdef';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789abcdef';
process.env.BCRYPT_ROUNDS = '4';
process.env.SLOT_MINUTES = '60';
process.env.DAY_START_HOUR = '6';
process.env.DAY_END_HOUR = '22';
process.env.SLOT_TZ_OFFSET_MINUTES = '330';
process.env.CHECKIN_GRACE_MINUTES = '10';
process.env.CHECKIN_EARLY_MINUTES = '5';
process.env.MAX_ACTIVE_BOOKINGS_PER_USER = '2';
process.env.BOOKING_HORIZON_DAYS = '7';
