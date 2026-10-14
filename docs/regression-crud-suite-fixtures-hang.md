# Regression — Phase 4 CRUD test suite: 300s hang, FK-blocked cleanup, response-shape misses

**Date:** 2026-10-12 · **Broke:** `npm test` after adding `portal/backend/tests/crud.test.ts` · **Status:** fixed, suite 50/50

## What broke (in order discovered)

1. **Full suite hung ≥300s with ZERO output** (`npm test 2>&1 | tail -40` produced nothing until killed).
2. **Rerun failed at `test.before`** — `Unique constraint failed on the fields: (username)` for fixtures `p4admin`/`p4limited`.
3. **`test.after` crashed** — `PrismaClientUnknownRequestError` FK `SubClient_clientId_fkey` RESTRICT (code `23001`) while deleting users → fixtures left in DB.
4. **3 cascading assertion failures** — `role_name` undefined in store/update responses.
5. (Pre-run review catch) **`users/store` spread raw snake_case body into `prisma.user.create`** → would throw unknown-arg `first_name`.

## Root causes

| # | Root cause | Why it looked different |
|---|---|---|
| 1a | **undici keep-alive pool** holds idle sockets open; `server.close()` waits for them → `test.after` never resolves (hung forever; 300s coincidence = undici `headersTimeout` is also 300 000 ms). | `tests/auth.test.ts:89` uses the same plain `server.close(r)` and passes — it never hung only because Node's runner killed the child first there; not a safe pattern to copy. |
| 1b | **`| tail` masks everything**: tail only prints its last-N-lines window when stdin reaches EOF — a hung pipeline prints nothing, so failures looked like a silent hang rather than a stalled after-hook. | Diagnostics problem, not code. |
| 2 | **Fixtures not idempotent** — first run created rows; its after-hook died (3), so reruns hit unique constraints instead of starting clean. | No pre-clean existed; `before` assumed empty DB. |
| 3 | **Cleanup order violated FKs** — `user.deleteMany` ran BEFORE `subClient.deleteMany`, but `SubClient.clientId` → `User.id` is RESTRICT. Same wrong order in `before` wipe. | Test created `sub-clients` rows pointing at fixture users (`client_id`). |
| 4 | **Response shape divergence**: `users/store` + `users/update` returned `userJson + roles + permissions` but omitted `role_name`/`teams`, while list row and session payload include them (recon §5.3/§2). No capture exists for these responses (recon gap) → contract had to be chosen; test chose the consistent one. | Shape existed in 3 places, edited independently. |
| 5 | Body spread `{...fields}` carried snake_case keys into Prisma. | Type-blind: zod output keys ≠ Prisma column names. |

## Exact fixes

- **`tests/crud.test.ts`**
  - `wipeFixtures()` — idempotent; **FK-safe order**: `subClient` → `userRole`/`userTeam` → `user` → `role`/`team`. Called at start of `test.before` (recovers from crashed runs) AND in `test.after`.
  - `test.after`: `server.closeAllConnections?.()` **before** `server.close(...)` — destroys keep-alive sockets so the hook always completes.
- **`src/routes/users.ts`**
  - store: explicit snake_case→Prisma field mapping (never spread); `const { roles, teams } = b` destructured for `syncLinks`.
  - new `fullUserJson(id)` helper = §5.3 object + counts + `role_name` + `roles[]` + `permissions[]` + `teams[]`; used by **store** and **update** (detail keeps its guid/id lookup but returns the identical shape).

## How tested

- `node --import tsx --test --test-timeout=25000 tests/crud.test.ts` → **15/15**.
- Full suite twice: flagged run and canonical **`npm test` → 50/50, exit 0** (no timeout flag needed → hang gone).
- Post-run residue check: `p4*` users/roles/teams/sub-clients counts all **0**.

## Do-not-repeat rules

1. Never wait on `server.close()` in a fetch-based test without `closeAllConnections()` first.
2. Never `| tail` a possibly-hanging command — redirect to a file, then grep (this cost a full 300s blind retry).
3. Test fixtures must wipe themselves in `before` (idempotent) with FK-parents-first order.
4. Never spread a validated request body into `prisma.*.create/update` — map keys explicitly (zod snake_case ≠ Prisma camelCase).
5. When three responses of one resource share a contract (store/update/detail), build them through one helper so a shape fix lands everywhere.
6. `pkill -f <pattern>` matches your own shell cmdline → self-kill; scope patterns (this killed the session shell once).
