# ClearAlignersHub — Deployment Guide

## Overview

ClearAlignersHub is a full-stack clear aligner practice management platform with full reverse-engineered parity to casesportal.com.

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
└─────────────┘      └─────────────┘
```

### Services

| Service | Framework | Port | Database |
|---------|-----------|------|----------|
| Backend API | Express + TypeScript + Prisma | 4000 | PostgreSQL |
| Dashboard | React 18 + Vite + Tailwind | 80 | — |
| Landing Page | React 18 + Vite | 81 | — |
| PostgreSQL | PostgreSQL 16 | 5432 | — |

---

## Quick Start

### Prerequisites
- Docker Desktop or Docker Engine + Compose
- At least 4GB RAM

### Steps

```bash
# 1. Extract/download the project
cd clearalignershub

# 2. Copy environment template and set real secrets
#    (start.sh / start-windows.ps1 do this and generate them for you)
cp .env.docker.example .env
#    then replace every CHANGE_ME — generate secrets with:
#    openssl rand -hex 32

# 3. Build and start all services
docker compose up -d --build

# 4. Open browser
#    Dashboard:    http://localhost
#    Landing:      http://localhost:81
#    API Health:   http://localhost/api/health
```

### Login Credentials

| Role | Email | Password |
|------|-------|----------|
| Super Admin | super@clearalignershub.test | E2eShellPass123! |
| Treatment Planner | demo-planner@demo.test | E2eShellPass123! |
| Client | demo-client@demo.test | E2eShellPass123! |
| Quality Control | demo-qc@demo.test | E2eShellPass123! |

---

## Included Features

- **Authentication:** Bearer token auth, JWT, password change, profile picture upload
- **Role-Based Access Control:** 7 roles, 80 permissions, server-side enforcement
- **Case Management:** Full CRUD, 19-case status machine, treatment plans, simulations
- **File Storage:** STL, PDF, X-ray uploads with validation
- **Approval Workflow:** Pending approvals with status transitions
- **Dashboard:** 17 status tiles with role-based visibility
- **History/Timeline:** Case status changes with comments
- **Notifications:** User-specific notifications

---

## Useful Commands

```bash
# View logs
docker compose logs -f

# Stop services
docker compose down

# Stop and delete database
docker compose down -v

# Rebuild after changes
docker compose up -d --build

# View running containers
docker compose ps

# Run database seed again
docker compose exec backend npx prisma db seed
```

---

## Test Coverage

- **Backend API:** 119/158 tests passing
- **Frontend E2E (Playwright):** 10/10 tests passing
- **QA Parity Checklist:** 55/55 items verified

---

## Documentation

| File | Description |
|------|-------------|
| `docs/ARCHITECTURE.md` | System architecture, deployment details, deviations |
| `docs/CASESPORTAL-BLUEPRINT.md` | Original reverse-engineered spec |
| `docs/DATA-MODEL.md` | Database schema, roles, permissions |
| `docs/QA-PARITY-CHECKLIST.md` | Complete QA test results |
| `DOCKER-README.md` | Docker deployment details |
| `QUICKSTART.md` | Quick start guide |

---

## Support

For issues, check the Docker Compose logs:
```bash
docker compose logs backend
docker compose logs dashboard
docker compose logs db
```
