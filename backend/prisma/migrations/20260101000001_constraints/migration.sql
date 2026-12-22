-- Database-level protection against double booking.
-- Prisma cannot express these, so they live in a hand-written migration.
-- NOTE: tsrange (timestamp WITHOUT time zone) is used because the columns are
-- TIMESTAMP(3); tstzrange would require a non-immutable cast and be rejected.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 1) Two ACTIVE bookings can never overlap on the same machine.
ALTER TABLE "Booking" ADD CONSTRAINT booking_no_machine_overlap
  EXCLUDE USING gist ("machineId" WITH =, tsrange("startsAt", "endsAt") WITH &&)
  WHERE ("status" IN ('CONFIRMED', 'CHECKED_IN'));

-- 2) One student can never hold two overlapping ACTIVE bookings.
ALTER TABLE "Booking" ADD CONSTRAINT booking_no_user_overlap
  EXCLUDE USING gist ("userId" WITH =, tsrange("startsAt", "endsAt") WITH &&)
  WHERE ("status" IN ('CONFIRMED', 'CHECKED_IN'));

-- 3) Sanity: a booking must end after it starts.
ALTER TABLE "Booking" ADD CONSTRAINT booking_time_order CHECK ("endsAt" > "startsAt");

-- 4) A student can wait for a given machine/slot only once at a time.
CREATE UNIQUE INDEX "WaitlistEntry_active_unique"
  ON "WaitlistEntry" ("userId", "machineId", "startsAt") WHERE "status" = 'WAITING';
