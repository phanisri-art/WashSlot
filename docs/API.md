# API overview

Base URL `http://localhost:3000/api/v1` - interactive docs: **http://localhost:3000/api/docs** (Swagger, with "Authorize" for the bearer token).
Errors: `{ statusCode, message, path, timestamp }`. Booking conflicts are `409`, rule violations (maintenance, limit) `422`.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register` `POST /auth/login` `POST /auth/refresh` `POST /auth/logout` `GET/PATCH /auth/me` |
| System | `GET /health` `GET /config` (public) |
| Machines | `GET /machines` `GET /machines/:id` - admin: `POST /machines` `PATCH /machines/:id` `PATCH /machines/:id/status` `GET/POST /machines/:id/maintenance` |
| Slots | `GET /machines/:id/slots?date=YYYY-MM-DD` `GET /slots?date=` `GET /slots/recommended?date=&machineId=` |
| Bookings | `POST /bookings` `GET /bookings/mine/upcoming` `GET /bookings/mine/history` `GET /bookings/:id` `POST /bookings/:id/cancel` `POST /bookings/:id/check-in` |
| Waiting list | `POST /waitlist` `GET /waitlist/mine` `DELETE /waitlist/:id` |
| Notifications | `GET /notifications` `GET /notifications/unread-count` `PATCH /notifications/:id/read` `POST /notifications/read-all` `POST /notifications/devices` `DELETE /notifications/devices/:token` |
| Admin | `GET /admin/users` `GET /admin/bookings` `POST /admin/bookings/:id/cancel` `GET /admin/analytics/{summary,daily,peak-hours,utilization}` |

Create a booking:
```
POST /bookings   { "machineId": "<uuid>", "startsAt": "2026-11-05T04:30:00.000Z" }
```
`startsAt` must be exactly the start of a slot returned by the slots endpoint.
