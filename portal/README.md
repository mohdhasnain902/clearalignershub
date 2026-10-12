# ClearAlignersHub

Digital orthodontic design studio platform. Doctors and patients create cases, upload scans and documents, and an admin reviews and creates 3D design results. One-to-one case-based chat.

## Stack

- **Frontend:** Vite + React + TypeScript + Tailwind CSS + shadcn/ui
- **Backend:** Node.js + Express + TypeScript + Prisma + PostgreSQL
- **Auth:** JWT (access + refresh tokens) with httpOnly cookies
- **Roles:** admin | doctor | patient
- **File storage:** Local disk, any file type, 500MB max
- **Email:** Nodemailer + Gmail (for admin-invited users)

## Project Structure

```
/mnt/data/Projects/clearalignershub/
├── landing/              # Existing Lovable landing page (Lovable branding stripped)
├── dashboard/            # React dashboard (Vite + TS) — port 5174
├── backend/              # Express API (TS) — port 3000
├── prisma/               # Prisma schema + seed
├── storage/              # File storage: storage/cases/{caseId}/uploads|results/
└── README.md             # This file
```

## Quick Start

1. **PostgreSQL:** Make sure PostgreSQL is running on localhost:5432
2. **Backend:** `cd backend && npm install && npx prisma db push && npx tsx prisma/seed.ts && npm run dev`
3. **Dashboard:** `cd dashboard && npm install && npm run dev`
4. **Landing:** `cd landing && npm install && npm run dev`

## Default Users (from seed)

| Role   | Email                      | Password    |
|--------|----------------------------|-------------|
| Admin  | admin@clearalignershub.com | admin123    |
| Doctor | dr.smith@clearalignershub.com | doctor123 |
| Patient| patient@example.com        | patient123  |

## API Documentation

See `API.md` for full endpoint reference.

## Deployment

See `DEPLOYMENT.md` for VPS deployment guide (nginx + SSL + PM2).