# WashSlot - Smart Hostel Laundry Slot Management

## 1. Problem statement
A hostel with ~120 residents has only 2 washing machines. Students physically wait in line, wasting time and causing conflicts.

## 2. Solution
WashSlot replaces the physical queue with digital slot booking: students book a machine/time slot from a mobile app, join a waiting list when a slot is taken, and must check in on time or lose the slot. Admins manage machines, maintenance and bookings from a web dashboard and see usage analytics.

## 3. Features
**Students (mobile):** register/login, machine status (AVAILABLE / IN_USE / MAINTENANCE / OUT_OF_SERVICE), pick date, see slots, book, cancel, upcoming + history, waiting list with auto-promotion, check-in with configurable grace period, in-app + push notifications, "quiet slot" recommendations.
**Admins (web):** dashboard cards + charts, add/edit machines, change status, schedule maintenance (auto-cancels affected bookings and notifies students), view/cancel bookings, user list, analytics (bookings/day, peak hours, utilization, cancellation and no-show rates, most used machine).
**Guarantee:** two students can never hold the same machine/slot - enforced inside PostgreSQL ([docs/CONCURRENCY.md](docs/CONCURRENCY.md)).

## 4. Architecture
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
```
Expo app --\                                   /-- PostgreSQL (source of truth + constraints)
            >-- HTTPS/REST (JWT) -- NestJS API --- Redis (locks, optional)
Next.js  --/                                   \-- Firebase Cloud Messaging -> student phones
```

## 5. Technology stack
NestJS 10 + TypeScript, Prisma 5, PostgreSQL 16, Redis 7 (ioredis), Next.js 14 (App Router), React Native + Expo SDK 52, JWT + bcrypt, Swagger, Jest + Supertest, Docker Compose, GitHub Actions, firebase-admin (FCM). Node.js 20 LTS (22 also works).

## 6. Project structure
```
WashSlot/
  backend/    NestJS API (src/, prisma/ schema+migrations+seed, test/ e2e, Dockerfile)
  web/        Next.js admin dashboard (app/, components/, lib/, Dockerfile)
  mobile/     Expo student app (App.tsx, src/screens, src/components)
  docs/       architecture, API, database, concurrency, testing, AWS
  docker/     Postgres init script (creates the test database)
  .github/workflows/  ci.yml, deploy-aws.yml (manual)
  docker-compose.yml  .env.example
```

## 7. Database design
See [docs/DATABASE.md](docs/DATABASE.md). Tables: User, DeviceToken, Machine, Booking, WaitlistEntry, MaintenanceRecord, Notification.

## 8-12. Local installation (Windows CMD)
Prerequisites: Node 20 or 22, Git, Docker Desktop.

Check the ports are free (no output = free):
```
netstat -ano | findstr ":5433 :6380 :3000 :3001"
```
If something is listed, change `POSTGRES_PORT`, `REDIS_PORT`, `BACKEND_PORT` or `WEB_PORT` in the root `.env` (and `DATABASE_URL`/`REDIS_URL` in `backend/.env`).

**1. Infrastructure (Postgres + Redis)**
```
copy .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
Edit `.env`: set `POSTGRES_PASSWORD`, and paste two *different* generated strings into `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`. Then:
```
docker compose up -d postgres redis
```

**2. Backend** (http://localhost:3000, Swagger http://localhost:3000/api/docs)
```
cd backend
copy .env.example .env
```
Edit `backend/.env`: same DB password in `DATABASE_URL` and `TEST_DATABASE_URL`, same two JWT secrets. Then:
```
npm install
npx prisma generate
npx prisma migrate deploy
npm run seed
npm run start:dev
```

**3. Web dashboard** (http://localhost:3001)
```
cd web
copy .env.example .env.local
npm install
npm run dev
```

**4. Mobile app**
```
cd mobile
copy .env.example .env
npm install
npx expo install --fix
npx expo start
```
Set `EXPO_PUBLIC_API_URL` in `mobile/.env`: `http://10.0.2.2:3000/api/v1` for the Android emulator, or `http://<your-PC-LAN-IP>:3000/api/v1` (from `ipconfig`) for a physical phone on the same Wi-Fi (allow Node through Windows Firewall). Expo Go from the store only supports recent SDKs; if it says the project is incompatible run `npx expo install expo@latest` then `npx expo install --fix`.

**Run everything in Docker instead**
```
docker compose --profile full up --build
```
(backend + web + Postgres + Redis; seeds dev data automatically.)

**Development accounts (DEVELOPMENT ONLY - created by the seed)**
| Role | Email | Password |
|---|---|---|
| Admin | admin@washslot.dev | Admin@12345 |
| Students | student1@washslot.dev ... student3@washslot.dev | Student@12345 |

## 13-15. API documentation
Swagger UI at `/api/docs`; endpoint table in [docs/API.md](docs/API.md).

## 16. Testing
```
cd backend
npm test            # unit tests (no services needed)
npm run test:e2e    # needs Postgres running; uses washslot_test database
npm run lint        # type-check
npm run build
cd ..\web && npm run lint && npm run build
```
Details: [docs/TESTING.md](docs/TESTING.md). If `washslot_test` does not exist: `docker compose exec postgres createdb -U washslot washslot_test`.

## 17. Security and concurrency approach
* bcrypt password hashing; JWT access (15 min) + rotating refresh tokens stored only as hashes; role is never client-settable.
* Global JWT guard (opt-out with `@Public()`), role guard, DTO whitelist validation (unknown fields rejected), Helmet, CORS allow-list, rate limiting (stricter on auth), safe error bodies, no secrets in Git.
* Double-booking prevention: Redis lock -> `FOR UPDATE` transaction -> in-transaction checks -> **PostgreSQL exclusion constraints** as the final guarantee. See [docs/CONCURRENCY.md](docs/CONCURRENCY.md).
* Web dashboard keeps tokens in `localStorage` (simple for a student project); for stricter setups move to httpOnly cookies.

## 18. Deployment
[docs/DEPLOYMENT_AWS.md](docs/DEPLOYMENT_AWS.md): cost options first, nothing created automatically.

## 19. Future enhancements
Per-student weekly quotas, QR-code check-in at the machine, admin-editable settings UI, dryers as a second resource type, iOS push via APNs/FCM setup, httpOnly-cookie sessions, Redis-backed rate limiting for multi-instance deployments.

## Firebase (optional, manual)
Without credentials push is logged to the backend console and the in-app Notifications screen still works. To enable real push: create a Firebase project, generate a service-account key, copy `project_id`, `client_email`, `private_key` into `backend/.env` as `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, and add `google-services.json` to a development build of the mobile app (not possible in Expo Go).
