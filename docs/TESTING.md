# Testing

| Command (in `backend/`) | What it runs | Needs |
|---|---|---|
| `npm test` | unit tests: slot grid, check-in window, maintenance blocking, recommendation ranking | nothing |
| `npm run test:e2e` | e2e against a real PostgreSQL: auth, roles, booking rules, **concurrency**, cancel, waiting list, check-in, no-show sweep, maintenance, analytics | Postgres (`washslot_test` DB), Redis optional |
| `npm run lint` | `tsc --noEmit` | `prisma generate` first |

e2e tests TRUNCATE tables, so they refuse to run unless the database name ends with `_test`.
`TEST_DATABASE_URL` points to it (see `backend/.env.example`). The docker-compose Postgres creates `washslot_test` automatically on first start; if your volume pre-dates that, run
`docker compose exec postgres createdb -U washslot washslot_test`.
