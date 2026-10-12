// ClearAlignersHub API entry — Phase 2 (auth/session). Docs: ARCHITECTURE.md §11.
import "dotenv/config";
import express from "express";
import cors from "cors";
import { prisma } from "./lib/prisma.js";
import { fail } from "./lib/envelope.js";
import { authRouter } from "./routes/auth.js";

export function createApp() {
  const app = express();
  // Bearer-token auth → CORS without credentials; Vite proxies /api in dev.
  app.use(cors());
  app.use(express.json());

  // Liveness + DB reachability (tests + docker healthcheck later)
  app.get("/api/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: "ok", db: true });
    } catch {
      res.status(503).json({ status: "degraded", db: false });
    }
  });

  app.use("/api", authRouter);

  // 404 — envelope shape for unknown API routes
  app.use("/api", (_req, res) => fail(res, 404, "Not found"));

  // Terminal error handler — envelope, log server-side, never leak stack to client
  app.use(
    (err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      console.error(err);
      return fail(res, 500, "Internal server error");
    }
  );

  return app;
}

// Listen only when run directly (tests import createApp and bind :0 themselves).
import { pathToFileURL } from "node:url";
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const port = Number(process.env.PORT ?? 4000);
  createApp().listen(port, () => {
    console.log(`clearalignershub-api listening on :${port}`);
  });
}
