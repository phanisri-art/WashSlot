# Preventing double bookings

Two students click "Book" on Machine 1, 10:00-11:00 at the same millisecond. Exactly one must win.

Four layers, from cheapest to strongest:

1. **Redis lock** `lock:slot:<machine>:<start>` (`SET NX PX`). The second request is rejected immediately with `409`. If Redis is down the lock *fails open* - layers 2-4 still protect the data.
2. **Transaction + `SELECT ... FOR UPDATE` on the machine row.** Bookings for one machine are serialised, so the checks below cannot interleave.
3. **Pre-checks inside the transaction**: maintenance, per-student limit, student overlap, slot taken - each returns a precise error message.
4. **PostgreSQL exclusion constraints** (migration `20260101000001_constraints`):
   ```sql
   EXCLUDE USING gist ("machineId" WITH =, tsrange("startsAt","endsAt") WITH &&)
     WHERE ("status" IN ('CONFIRMED','CHECKED_IN'));   -- no machine overlap
   EXCLUDE USING gist ("userId" WITH =, tsrange("startsAt","endsAt") WITH &&)
     WHERE ("status" IN ('CONFIRMED','CHECKED_IN'));   -- no student overlap
   ```
   Even a buggy deploy or a direct SQL insert cannot create an overlapping active booking. Cancelled / no-show rows are excluded so slots free up correctly. If this constraint fires, the API maps it to `409`.

Tests (`backend/test/booking.e2e-spec.ts`): 2 simultaneous requests, 12 simultaneous requests, one student double-submitting, and a test that bypasses the service entirely and inserts via Prisma to prove the constraint itself rejects the second row.
