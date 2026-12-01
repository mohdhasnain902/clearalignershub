# ClearAlignersHub — Docker Deployment

Complete Docker setup for running the ClearAlignersHub portal locally or for sharing with testers.

## Architecture

| Service | Port | Description |
|---------|------|-------------|
| **PostgreSQL** | 5432 | Database |
| **Backend API** | 4000 | Express + TypeScript + Prisma |
| **Dashboard** | 80 | React + Vite SPA (served via nginx, proxies `/api` to backend) |
| **Landing Page** | 80 | React + Vite static site |
| **Nginx Proxy** | 80 | Single-entry reverse proxy (optional) |

---

## Quick Start

### 1. Clone or copy the project
```bash
cd /path/to/clearalignershub
```

### 2. Create environment file
```bash
cp .env.docker.example .env
# Replace every CHANGE_ME (openssl rand -hex 32); start.sh does this for you.
# Edit .env if you need to change passwords, ports, etc.
```

### 3. Build and start all services
```bash
docker compose up -d --build
```

### 4. Access the application

| Service | URL |
|---------|-----|
| **Dashboard** (main portal) | http://localhost |
| **Landing Page** | http://localhost:81 |
| **Backend API** (direct) | http://localhost:4000 |
| **API Health Check** | http://localhost/api/health |

When using the nginx proxy (port 80):
- http://localhost → Dashboard (with internal `/api` proxy)
- http://localhost/api/health → Backend health check
- http://localhost/landing → Landing page

---

## Service URLs (without nginx proxy)

If you don't use the nginx service, access services directly:

| Service | URL |
|---------|-----|
| Dashboard | http://localhost:80 |
| Landing | http://localhost:81 |
| Backend API | http://localhost:4000 |
| PostgreSQL | localhost:5432 |

---

## Environment Variables

Copy `.env.docker.example` to `.env`, replace every `CHANGE_ME`, and customize:

| Variable | Default | Description |
|----------|---------|-------------|
| `POSTGRES_DB` | `clearalignershub` | Database name |
| `POSTGRES_USER` | `clearalignershub` | Database user |
| `POSTGRES_PASSWORD` | `clearalignershub_pass` | Database password |
| `DATABASE_URL` | auto-generated | Full PostgreSQL connection string |
| `JWT_SECRET` | `dev-only-change-me-in-production` | JWT signing secret |
| `JWT_REFRESH_SECRET` | `dev-only-change-me-in-production` | JWT refresh secret |
| `BACKEND_PORT` | `4000` | Backend API port |
| `DASHBOARD_PORT` | `80` | Dashboard port |
| `LANDING_PORT` | `81` | Landing page port |
| `FRONTEND_URL` | `http://localhost` | Frontend URL for CORS |
| `NODE_ENV` | `development` | Node environment |
| `EMAIL_USER` | *(empty)* | Gmail for notifications |
| `EMAIL_PASS` | *(empty)* | Gmail app password |

---

## Common Commands

```bash
# Start all services
docker compose up -d

# Start with rebuild (after code changes)
docker compose up -d --build

# View logs
docker compose logs -f

# View logs for a specific service
docker compose logs -f backend
docker compose logs -f dashboard

# Stop all services
docker compose down

# Stop and remove volumes (WARNING: deletes database)
docker compose down -v

# Restart a single service
docker compose restart backend

# Rebuild and restart a single service
docker compose up -d --build backend

# Execute commands inside a container
docker compose exec backend sh
docker compose exec db psql -U clearalignershub -d clearalignershub

# Run database seed again
docker compose exec backend npx prisma db seed

# Run Prisma Studio (database GUI)
docker compose exec backend npx prisma studio
```

---

## File Storage

Uploaded files (STL, PDF, images, X-rays) are stored in the `./storage` directory on the host, mounted into the backend container. This persists across container restarts.

```
./storage/
└── cases/
    └── <case-guid>/
        └── <uploaded-files>
```

---

## Database Management

The backend automatically runs Prisma migrations (`db push`) and seeders (`db seed`) on startup. To re-seed without restarting:

```bash
docker compose exec backend npx prisma db seed
```

To view the database with Prisma Studio:

```bash
docker compose exec backend npx prisma studio
# Then open http://localhost:5555 in your browser
```

---

## Production Deployment

1. Copy `.env.docker.example` to `.env`
2. Change all default passwords and JWT secrets (every `CHANGE_ME`)
3. Set `NODE_ENV=production`
4. Set `EMAIL_USER` and `EMAIL_PASS` (Gmail app password)
5. Set `FRONTEND_URL` to your actual domain
6. Run: `docker compose up -d --build`

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Backend can't connect to DB | Wait for DB to be healthy; check `docker compose logs db` |
| Backend healthcheck fails | Ensure `DATABASE_URL` in `.env` uses `db` as hostname (not `localhost`) |
| Dashboard shows blank page | Check `docker compose logs dashboard`; ensure backend is running |
| Nginx 502 Bad Gateway | Backend may still be starting; wait and retry |
| Permission issues on storage | `chmod -R 777 ./storage` on host |

---

## Project Structure (Docker-related)

```
clearalignershub/
├── docker-compose.yml              # Main orchestration
├── Dockerfile.backend              # Backend container
├── Dockerfile.dashboard            # Dashboard container (build + nginx)
├── Dockerfile.landing              # Landing page container (build + nginx)
├── .env.docker.example             # Environment template (copy to .env)
├── start.sh                        # Startup script (Unix/Mac)
├── start-windows.ps1               # Startup script (Windows PowerShell)
├── start-windows-auto.ps1          # Auto-download from GitHub + start (Windows PowerShell)
├── nginx/nginx.conf                # Main reverse proxy config
├── portal/backend/                 # Backend source
├── portal/dashboard/               # Dashboard source + nginx.conf
├── frontend/                       # Landing page source
├── storage/                        # File uploads (host-mounted)
├── docs/                           # Documentation
│   ├── ARCHITECTURE.md
│   ├── CASESPORTAL-BLUEPRINT.md
│   ├── DATA-MODEL.md
│   ├── FRONTEND-PROMPT.md
│   └── QA-PARITY-CHECKLIST.md
└── tests/                          # Playwright E2E tests
    └── portal/dashboard/tests/
        └── e2e-integration.test.ts
```

## Test Coverage

- **Backend API:** 119/158 tests passing
- **Frontend E2E (Playwright):** 10/10 tests passing
- **QA Parity Checklist:** 55/55 items verified

