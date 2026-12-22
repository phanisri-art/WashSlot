# Database schema

PostgreSQL 16, managed by Prisma migrations in `backend/prisma/migrations`.

| Table | Purpose | Key constraints |
|---|---|---|
| `User` | students and admins | unique `email`; `role` enum |
| `DeviceToken` | FCM tokens per user | unique `token`; cascade on user delete |
| `Machine` | washing machines | unique `name`; `status` enum |
| `Booking` | slot occupancy (single source of truth) | FKs to user/machine; **exclusion constraints** (machine overlap, user overlap); `endsAt > startsAt` check; indexes on (machine,start), (user,start), (status,start) |
| `WaitlistEntry` | FIFO queue per machine+slot | partial unique index: one `WAITING` entry per user/machine/slot |
| `MaintenanceRecord` | maintenance windows (`endsAt` null = ongoing) | cascade on machine delete |
| `Notification` | in-app notification feed | index (user, createdAt) |

Enums: `Role`, `MachineStatus`, `BookingStatus`, `WaitlistStatus`, `NotificationType`.

Note: the exclusion constraints and the partial index are in a hand-written migration because Prisma's schema language cannot express them. Always apply migrations with `prisma migrate deploy`.
