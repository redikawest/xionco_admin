#!/bin/sh
set -e

echo "[entrypoint] Menunggu MySQL siap..."
node /app/scripts/init-db.js

if [ "$RUN_SEED" = "true" ]; then
  echo "[entrypoint] Menjalankan seed data awal..."
  node /app/seed.js
fi

echo "[entrypoint] Menjalankan aplikasi..."
exec node /app/server.js
