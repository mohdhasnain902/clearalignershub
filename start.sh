#!/bin/bash
set -e

echo "========================================"
echo "  ClearAlignersHub — Docker Startup"
echo "========================================"

# Check if .env exists, copy from template if not
if [ ! -f .env ]; then
  echo "Creating .env from template..."
  cp .env.docker .env
fi

# Create storage directory if it doesn't exist
mkdir -p storage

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