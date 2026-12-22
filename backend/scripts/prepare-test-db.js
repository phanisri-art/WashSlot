// Applies migrations to the TEST database before e2e tests (cross-platform).
require('dotenv').config();
const { execSync } = require('child_process');
const url = process.env.TEST_DATABASE_URL;
if (!url) { console.error('TEST_DATABASE_URL is not set (see backend/.env.example).'); process.exit(1); }
if (!/_test(\?|$)/.test(url)) { console.error('TEST_DATABASE_URL database name must end with _test'); process.exit(1); }
execSync('npx prisma migrate deploy', { stdio: 'inherit', env: { ...process.env, DATABASE_URL: url } });
