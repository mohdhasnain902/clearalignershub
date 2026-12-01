#!/bin/bash
set -e

echo "========================================"
echo "  ClearAlignersHub — Docker Startup"
echo "========================================"

# N-01: build .env from the tracked template and generate real secrets.
# The backend refuses to start without JWT_SECRET, so a placeholder copy would
# only move the failure one step later.
if [ ! -f .env ]; then
  echo "Creating .env with freshly generated secrets..."
  cp .env.docker.example .env
  DBPW=$(openssl rand -hex 16)
  sed -i "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$DBPW/; \
          s#^DATABASE_URL=.*#DATABASE_URL=postgresql://clearalignershub:$DBPW@db:5432/clearalignershub?schema=public#; \
          s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/; \
          s/^JWT_REFRESH_SECRET=.*/JWT_REFRESH_SECRET=$(openssl rand -hex 32)/" .env
fi
# Uploads live in the `uploads` named volume (N-04) — no host folder to create.

# Build and start all services
echo "Building and starting ClearAlignersHub..."
docker compose up -d --build

echo ""
echo "========================================"
echo "  ClearAlignersHub is running!"
echo "========================================"
echo ""
echo "  Dashboard:    http://localhost"
echo "  Landing:      http://localhost:81"
echo "  API:          http://localhost:4000"
echo "  Health:       http://localhost/api/health"
echo ""
echo "  Login credentials:"
  echo "    super@clearalignershub.test / E2eShellPass123!"
  echo "    demo-planner@demo.test / E2eShellPass123!"
  echo "    demo-client@demo.test   / E2eShellPass123!"
  echo ""
echo "  Useful commands:"
echo "    docker compose logs -f          View logs"
echo "    docker compose down             Stop services"
echo "    docker compose down -v          Stop and delete database"
echo ""
echo "========================================"