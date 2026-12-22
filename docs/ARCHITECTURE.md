# Architecture

```
 Student app (Expo / React Native)        Admin dashboard (Next.js)
            \                                  /
             \------- HTTPS / REST (JWT) -----/
                          |
                    NestJS API  (api/v1, Swagger at /api/docs)
        guards: Throttler -> JWT -> Roles
        modules: auth, machines, slots, bookings, waitlist,
                 notifications, analytics, users, health
              /                 |                  \
      PostgreSQL            Redis (optional)     Firebase Cloud Messaging
  source of truth        locks, sweep leader      push to student devices
  (constraints!)         (fails open)             (console fallback in dev)
```

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Auth | Short-lived JWT access token (15 min) + rotating refresh token (7 days, stored only as SHA-256 hash). bcrypt for passwords. | Stateless API calls, revocable sessions, no secrets in clients. |
| Slots | Computed from env config (`SLOT_MINUTES`, `DAY_START_HOUR`, `DAY_END_HOUR`); **no slots table**. A slot is taken iff an active booking row exists. | Nothing to get out of sync; changing slot length needs no data migration. |
| Time zone | `SLOT_TZ_OFFSET_MINUTES` (default 330 = IST) defines the hostel's local day. DB stores UTC. | A hostel lives in one time zone; keeps logic simple and testable. |
| Concurrency | DB exclusion constraints + row lock + Redis lock (see CONCURRENCY.md). | Correctness lives in PostgreSQL, Redis only reduces contention. |
| Waiting list | FIFO, auto-promotion through the same booking engine when a booking is cancelled. | No race between "notify" and "someone else grabs it". |
| No-show | Cron sweep every minute (Redis leader lock) marks `CONFIRMED` bookings older than the grace period as `NO_SHOW`. | Configurable via `CHECKIN_GRACE_MINUTES`. |
| Machine status | `IN_USE` is derived (a checked-in booking is running); `MAINTENANCE`/`OUT_OF_SERVICE` are admin-set and create `MaintenanceRecord`s. | Status can never contradict the bookings table. |

## Booking lifecycle

`CONFIRMED -> CHECKED_IN -> COMPLETED`, `CONFIRMED -> CANCELLED`, `CONFIRMED -> NO_SHOW`.
Only `CONFIRMED` and `CHECKED_IN` occupy a slot.
