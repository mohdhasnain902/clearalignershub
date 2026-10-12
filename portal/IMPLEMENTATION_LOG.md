# ClearAlignersHub — Implementation Log

## Session: 2026-09-28+ (ongoing)

---

## What Was Done

### Auth System (existing)
- httpOnly cookies: accessToken (15min), refreshToken (7days)
- Auto-refresh every 10min via AuthContext.tsx
- Global 401 handler in api/index.ts: refresh → retry → redirect to /login
- ProtectedRoute.tsx guards all /dashboard/* routes
- Login creds: admin/admin123, dr.smith/doctor123, patient/patient123

### Theme (olive/white)
- CSS tokens in index.css (--olive-primary, --gold-accent, etc.)
- Components/animations CSS files
- Replaced dark/futuristic theme with olive/white from clearalignershub.com

### Dashboard Fixes
- AdminDashboard.tsx: status badge hover, toggle switch, stats colors
- DashboardLayout.tsx: width fix (max-w-7xl → w-full)
- LoginPage.tsx + RegisterPage.tsx: reverted max-w-md → w-full

### Static Site (frontend)
- Moved from clearalignershub-main to clearalignershub/frontend
- Vite on port 8080
- Removed #root max-width/margin/padding from App.css
- Removed skip-link from Navbar.tsx + index.css
- Components use max-w-7xl mx-auto (causes side gaps — not yet fixed)

### Folder Reorganization
- /mnt/data/Projects/clearalignershub/portal/ — dashboard + backend
- /mnt/data/Projects/clearalignershub/frontend/ — static marketing site
- Removed nested clearalignershub/ inside portal

### Images Analyzed (3 of 6)
- client login url.jpeg: User Role (client), Client Login URI fields
- permissions list.jpeg: 80+ permissions in 4-column checkbox grid
- role assigning.jpeg: Create User form with Monthly Target, Password, Mobile, Role dropdown, permissions checkboxes

### Rate-Limited Images (not analyzed)
- Cases page (priority, urgent, modifications, need more info, ortho button)
- All cases page
- User management page

---

## Approved Plan — RBAC + Cases Management

## Step 1 — Prisma Schema ✅
- Added Role, Permission, RolePermission, UserRole models
- Extended User: monthlyTarget, mobileNumber
- Extended Case: priority (Enum), status (Enum)
- Migrated DB with `prisma db push --accept-data-loss`

## Step 2 — Seed ✅
- 10 roles + 77 permissions seeded via seed.cjs

## Step 3 — Backend Routes ✅
- `src/routes/users.ts` — GET /api/users, POST /api/users, GET /:id, PATCH /:id, DELETE /:id
- `src/routes/roles.ts` — GET /api/roles, GET /:name, POST /:name/permissions, DELETE /:name/permissions/:code, GET /permissions/all
- `src/routes/cases.ts` — PATCH /:id/priority, PATCH /:id/status added
- `src/middleware/rbac.ts` — permissionMiddleware, anyPermission (not yet wired into routes)
- `src/index.ts` — mounted /api/users, /api/roles

## Step 4 — Frontend ✅ (completed to 100%)
- `UsersPage.tsx` — user list + New User modal with permissions checkboxes (3-col grid)
- `RolesPage.tsx` — role list + permission grid (4-col) + Create User button
- `AllCasesPage.tsx` — all cases table with filters + priority sort
- `AdminDashboard.tsx` — priority column + filter, urgent-first sort, Mods/Need Info badges, "Updated by Ortho" button
- `DashboardLayout.tsx` — Cases, All Cases, Users, Roles nav links

---

## Active Servers
- Dashboard: http://localhost:5174
- Frontend: http://localhost:8080
- Backend: http://localhost:3000
- PostgreSQL: /home/arcore/pgsocket:5432