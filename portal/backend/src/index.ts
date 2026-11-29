// ClearAlignersHub API entry — Phase 2 (auth/session). Docs: ARCHITECTURE.md §11.
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { prisma } from "./lib/prisma.js";
import { fail } from "./lib/envelope.js";
import { StatusMachineError } from "./lib/statusMachine.js";
import { authRouter } from "./routes/auth.js";
import { rolesRouter, rolesExtrasRouter } from "./routes/roles.js";
import { permissionsRouter } from "./routes/permissions.js";
import { teamsRouter, teamExtrasRouter } from "./routes/teams.js";
import { subClientsRouter } from "./routes/subClients.js";
import { usersRouter } from "./routes/users.js";
import {
  casesRouter,
  caseMiscRouter,
  completedCasesRouter,
  userCaseExtrasRouter,
} from "./routes/cases.js";
import { dashboardRouter } from "./routes/dashboard.js";
import { casePlansRouter, casePlanMiscRouter } from "./routes/casePlans.js";
import {
  pendingApprovalsRouter,
  pendingApprovalsMiscRouter,
} from "./routes/pendingApprovals.js";
import {
  notificationsRouter,
  notificationsMiscRouter,
} from "./routes/notifications.js";

export function createApp() {
  const app = express();
  // F-15: behind nginx without this every client shares the proxy IP, which
  // makes the login rate limiter one global bucket (account lock-out DoS).
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  // F-15: this is a JSON API — CSP is the SPA's job, and uploaded PDFs/images
  // are fetched from the dashboard origin, so allow cross-origin resources.
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );
  // Bearer-token auth → CORS without credentials; Vite proxies /api in dev.
  // Same-origin by default; set CORS_ORIGINS only when the SPA is hosted elsewhere.
  app.use(cors({ origin: process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(",") : false }));
  app.use(express.json({ limit: "1mb" }));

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

  // Phase 4 — resource CRUD (blueprint §4.1–4.7): generic verbs + user extras.
  app.use("/api/roles", rolesRouter);
  app.use("/api", rolesExtrasRouter); // extension: /roles/:id/permissions GET|PUT
  app.use("/api/permissions", permissionsRouter);
  app.use("/api/teams", teamsRouter);
  app.use("/api", teamExtrasRouter); // singular /team/assign-teams|remove-teams|get-teams-detail
  app.use("/api/sub-clients", subClientsRouter);
  app.use("/api/users", usersRouter);

  // Phase 4 Step 3 — patient cases (hand-rolled; recon §4.8 exact paths).
  // Mount order: concrete subpaths on /api BEFORE casesRouter so Express never
  // shadows them under /patient_cases/:id.
  app.use("/api/patient_cases", casesRouter);
  app.use("/api/patient_case", completedCasesRouter); // singular path
  app.use("/api", caseMiscRouter); // /cases_histories, /check_case_id, /files
  app.use("/api", userCaseExtrasRouter); // /user/treatment-planners[+quality-check]

  // Phase 4 Step 4 — dashboard, case plans, pending approvals, notifications.
  app.use("/api", dashboardRouter); // /admin/dashboard
  app.use("/api/case_plans", casePlansRouter);
  app.use("/api", casePlanMiscRouter); // /case_plan_upload_detail/:id, /uploads/pdf/:name
  // D-4B-3 dual-mount: recon underscore (authoritative) + FRONTEND hyphen alias.
  app.use("/api/pending_approvals", pendingApprovalsRouter);
  app.use("/api/pending-approvals", pendingApprovalsRouter);
  app.use("/api", pendingApprovalsMiscRouter); // /uploads/images/:name
  app.use("/api/notifications", notificationsRouter);
  app.use("/api", notificationsMiscRouter); // /notifications_read_all

  // 404 — envelope shape for unknown API routes
  app.use("/api", (_req, res) => fail(res, 404, "Not found"));

  // Terminal error handler — envelope, log server-side, never leak stack to client
  app.use(
    (err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      // Status-machine errors thrown outside a local try (e.g. resolveClientId
      // in store/update) must still be a clean 4xx, not a 500.
      if (err instanceof StatusMachineError) return fail(res, err.httpStatus, err.message);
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
