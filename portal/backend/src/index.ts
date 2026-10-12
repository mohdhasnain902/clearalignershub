// ClearAlignersHub API — minimal entry (Phase 1).
// Auth/routes land in Phase 2+ per docs/ARCHITECTURE.md §11; old demo src deleted (D7).

import express from "express";
import { PrismaClient } from "@prisma/client";

const app = express();
const prisma = new PrismaClient();

app.use(express.json());

// Liveness + DB reachability (used by tests and docker healthcheck later)
app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", db: true });
  } catch {
    res.status(503).json({ status: "degraded", db: false });
  }
});

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => {
  console.log(`clearalignershub-api listening on :${port}`);
});
