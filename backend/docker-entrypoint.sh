#!/bin/sh
set -e
npx prisma migrate deploy
if [ "$SEED_ON_START" = "true" ]; then
  # Dev convenience: idempotent seed (2 machines + DEVELOPMENT ONLY accounts)
  node prisma/seed.js
fi
exec node dist/main.js
