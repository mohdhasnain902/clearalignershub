#!/bin/sh
# busybox sh (node:20-alpine has no /bin/bash — bash shebang made exec fail
# with a misleading "no such file or directory").
set -e

echo "========================================"
echo "  ClearAlignersHub — Container Start"
echo "========================================"

# Wait for database to be ready
echo "Waiting for PostgreSQL to be ready..."
until pg_isready -h db -p 5432 -U clearalignershub -d clearalignershub; do
  echo "  PostgreSQL is unavailable - sleeping"
  sleep 2
done
echo "  PostgreSQL is ready!"

# Generate Prisma client
echo "Generating Prisma client..."
npx prisma generate

# Run database migrations (push schema)
echo "Running database migrations..."
npx prisma db push --accept-data-loss

# Seed the database with demo data
echo "Seeding database..."
npx prisma db seed

echo "========================================"
echo "  Database is ready!"
echo "========================================"

# Start the application
echo "Starting ClearAlignersHub API server..."
exec node dist/index.js