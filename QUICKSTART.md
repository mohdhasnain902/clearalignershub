# ClearAlignersHub — Docker Deployment Package

This package contains everything needed to run ClearAlignersHub in Docker.
No prior setup required — just run the start script.

## Quick Start

```bash
# 1. Extract this package to a folder
cd clearalignershub

# 2. Make the start script executable (Linux/Mac)
chmod +x start.sh

# 3. Start everything
./start.sh

# 4. Open your browser:
#    Dashboard: http://localhost
#    Landing:   http://localhost:81
#    API Health: http://localhost/api/health
```

## Login Credentials

| Role | Email | Password |
|------|-------|----------|
| Super Admin | super@clearalignershub.test | E2eShellPass123! |
| Treatment Planner | demo-planner@demo.test | E2eShellPass123! |
| Client | demo-client@demo.test | E2eShellPass123! |
| Quality Control | demo-qc@demo.test | E2eShellPass123! |

## What's Included

| Service | Port | Description |
|---------|------|-------------|
| Dashboard | 80 | Main clear aligners management portal |
| Landing Page | 81 | Public landing page |
| Backend API | 4000 | Express REST API with Prisma + PostgreSQL |
| PostgreSQL | 5432 | Database (internal) |

## Useful Commands

```bash
# View logs
docker compose logs -f

# Stop services
docker compose down

# Stop and delete all data (including database)
docker compose down -v

# Rebuild after code changes
docker compose up -d --build

# View running containers
docker compose ps
```

## Requirements

- Docker Desktop or Docker Engine + Compose
- At least 4GB RAM recommended

## Troubleshooting

**Backend not starting?**
- Check logs: `docker compose logs backend`
- Ensure PostgreSQL is healthy: `docker compose ps db`

**Can't connect to API?**
- Verify `.env` file exists: `ls .env`
- If missing: `cp .env.docker.example .env` (or just run `./start.sh`, which creates it with generated secrets)

**Permission denied on start.sh?**
- Run: `chmod +x start.sh`

## Architecture

```
┌─────────────┐      ┌──────────────┐      ┌─────────────┐
│   Nginx     │──────│   Dashboard   │      │   Landing   │
│   (port 80) │      │   (port 80)   │      │  (port 81)  │
└─────────────┘      └──────────────┘      └─────────────┘
         │
         │ /api
         ▼
┌─────────────┐      ┌──────────────┐
│   Backend   │──────│  PostgreSQL  │
│  (port 4000)│      │   (port 5432)│
└─────────────┘      └──────────────┘
```

All data persists in Docker volumes. To reset completely: `docker compose down -v`