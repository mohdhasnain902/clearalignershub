# Setup on a new PC

Run ClearAlignersHub (portal backend + dashboard) from a clean machine.

## Prerequisites

- **Node.js 20+** (repo tested on Node 26)
- **PostgreSQL 14+** running locally
- **npm**

## 1. Clone

g``bash
git clone <repo-url> clearalignershub
cd clearalignershub
```

## 2. Database

```bash
createdb clearalignershub
# or: psql -c 'CREATE DATABASE clearalignershub;'
```

## 3. Backend — API on :4000

```bash
cd portal/backend
npm install
cp .env.example .env
```

Edit `.env`:

```
DATABASE_URL=postgresql://<user>@127.0.0.1:5432/clearalignershub
PORT=4000
JWT_SECRET=<openssl rand -hex 32>
STORAGE_DIR=./storage
```

Then:

```bash
npm run db:push    # schema → Postgres (project uses `db push`, no migration files)
npm run db:seed    # idempotent: 80 permissions + 7 roles + bindings, then seed-demo (15 users + demo data)
npm run dev        # tsx watch → http://127.0.0.1:4000
```

Uploads land in `portal/backend/storage/` (created on demand).

### Optional demo data

```bash
npx tsx prisma/seed-cases-s5.ts   # 12 pinned S5 cases (countdown/e2e pins)
npx tsx prisma/seed-demo.ts       # re-run only: 18 demo cases + 15 users (all roles) — already chained into db:seed
```

Demo users: `demo-client@demo.test`, `demo-planner@demo.test`, `demo-qc@demo.test`, `demo-submit@demo.test`, … password `E2eShellPass123!` (see `prisma/seed-demo.ts`).

### Create the first super_admin

There is **no register endpoint** — only `/api/login`. `db:seed` (via `seed-demo.ts`) already creates `super@clearalignershub.test` / `E2eShellPass123!` as super_admin. Use this one-off only for a *custom* super_admin:

```bash
cd portal/backend
cat > create-admin.ts <<'EOF'
// One-off: create a super_admin. Delete after use.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
const prisma = new PrismaClient();
const email = process.argv[2] ?? "admin@example.com";
const password = process.argv[3] ?? "ChangeMe-Pass123!";
const hash = await bcrypt.hash(password, 10);
const user = await prisma.user.upsert({
  where: { email },
  update: {},
  create: {
    username: email.split("@")[0],
    email,
    passwordHash: hash,
    firstName: "Admin",
    lastName: "User",
    fullName: "Admin User",
  },
});
const role = await prisma.role.findUniqueOrThrow({ where: { name: "super_admin" } });
await prisma.userRole.upsert({
  where: { userId_roleId: { userId: user.id, roleId: role.id } },
  update: {},
  create: { userId: user.id, roleId: role.id },
});
console.log("super_admin ready:", email);
await prisma.$disconnect();
EOF
npx tsx create-admin.ts admin@example.com 'Your-Strong-Pass123!'
rm create-admin.ts
```

Login at the dashboard with that email (or username) + password.

## 4. Dashboard — SPA on :5174

```bash
cd portal/dashboard
npm install
npm run dev   # vite → http://localhost:5174 (proxies /api → :4000)
```

Open http://localhost:5174 and log in.

## 5. Tests

```bash
# backend unit/integration (node:test, ephemeral port, uses .env DATABASE_URL)
cd portal/backend && npm test

# dashboard e2e (needs backend :4000 + dashboard :5174 + seeds running)
cd portal/dashboard && node scripts/e2e-cases.mjs
# full list: scripts/e2e-*.mjs (Playwright-based suites need: npx playwright install chromium)
```

E2e suites create/clean their own fixtures (prefix-scoped); a few pin seed data — re-run the matching seed first if a pin fails after a wipe (see `docs/regression-*` files).

## Troubleshooting

| Symptom | Fix |
|---|---|
| `npm run db:push` connection refused | Postgres not running / wrong `DATABASE_URL` port |
| Login 401 on fresh DB | No users yet — run the create-admin step |
| Dashboard 500/blank on API calls | Backend not on :4000, or vite proxy not started (`npm run dev` in portal/dashboard) |
| Uploads 404 after restart | `STORAGE_DIR` must be an absolute or backend-relative path that exists/writable |
| Port conflict | Backend 4000 / dashboard 5174 are pinned in vite config and e2e scripts — free the ports, don't renumber |
