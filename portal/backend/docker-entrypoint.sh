#!/bin/sh
# busybox sh (node:20-alpine has no /bin/bash — bash shebang made exec fail
# with a misleading "no such file or directory").
set -e

echo "========================================"
echo "  ClearAlignersHub — Container Start"
echo "========================================"

# Wait for database to be ready (host/creds come from the compose env; the
# old hardcoded values broke any non-default POSTGRES_USER/DATABASE_URL).
DB_HOST=${POSTGRES_HOST:-db}
DB_PORT=${POSTGRES_PORT_INTERNAL:-5432}
DB_USER=${POSTGRES_USER:-clearalignershub}
DB_NAME=${POSTGRES_DB:-clearalignershub}
echo "Waiting for PostgreSQL to be ready..."
until pg_isready -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME"; do
  echo "  PostgreSQL is unavailable - sleeping"
  sleep 2
done
echo "  PostgreSQL is ready!"

# Generate Prisma client
echo "Generating Prisma client..."
npx prisma generate

# F-07 baseline: volumes created by historical `db push` have all tables but no
# _prisma_migrations row. Mark 0_init applied so migrate deploy won't CREATE TABLE.
# Fresh volumes: no User table → skip resolve, migrate deploy applies 0_init.
echo "Checking for pre-migrations schema (baseline)..."
BASELINE=$(node -e "
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
p.\$queryRawUnsafe(\"SELECT to_regclass('public.\\\"User\\\"') IS NOT NULL AS has_user, to_regclass('public._prisma_migrations') IS NOT NULL AS has_mig\")
  .then(r => { console.log(JSON.stringify(r[0])); return p.\$disconnect(); })
  .catch(e => { console.error(e); process.exit(1); });
")
echo "  baseline probe: $BASELINE"
HAS_USER=$(printf '%s' "$BASELINE" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>process.stdout.write(JSON.parse(d).has_user?'1':'0'))")
HAS_MIG=$(printf '%s' "$BASELINE" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>process.stdout.write(JSON.parse(d).has_mig?'1':'0'))")
if [ "$HAS_USER" = "1" ] && [ "$HAS_MIG" = "0" ]; then
  echo "  Existing schema without migration history — resolving baseline 0_init..."
  npx prisma migrate resolve --applied "0_init"
fi

# F-07: migrate deploy — NOT `db push --accept-data-loss` (can silently drop columns)
echo "Running database migrations (migrate deploy)..."
npx prisma migrate deploy

# Seed: RBAC always; demo only when SEED_DEMO=true (gated inside seed-all.ts)
echo "Seeding database (RBAC; demo gated by SEED_DEMO)..."
npx prisma db seed

echo "========================================"
echo "  Database is ready!"
echo "========================================"

# Start the application
echo "Starting ClearAlignersHub API server..."
exec node dist/index.js
