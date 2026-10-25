# Regression: multi-statement `psql -c` batch silently rolled back

**Date:** 2026-10-21 · **Project:** clearalignershub · **Severity:** silent no-op

## What broke
After `prisma db push` created `UserPermission`, a one-shot psql batch flipped live-DB rows to match the API contract:

```bash
psql … -c "UPDATE \"Role\" SET \"guardName\"='api' WHERE \"guardName\"='web';
           UPDATE \"Permission\" SET \"guardName\"='api' WHERE \"guardName\"='web';
           SELECT … FROM user_permissions;"   # table name pre-dates db push
```

psql printed `UPDATE 18` / `UPDATE 80`, then errored on the 3rd statement. Both UPDATEs were **rolled back** — the whole `-c` string is ONE implicit transaction in the simple-query protocol. Next test run failed: `roles: list …` expected `guard_name 'api'`, DB had `'web'`.

## Root cause
Multi-statement `psql -c "…; …; …"` = single implicit transaction. Any statement failure rolls back all. The success lines (`UPDATE n`) print **before** commit, so they lie.

## Fix
Re-run each UPDATE as its own `psql -c` (one statement = one transaction). Verify with `SELECT count(*) FILTER (WHERE "guardName"='web')` → 0.

## Prevention
- Never batch DDL/DML + dependent SELECT in one `psql -c`; use separate `-c` calls or a `.sql` file with explicit `BEGIN`/`COMMIT`.
- Always re-read the row after a data migration (`-tc "SELECT …"`) before trusting the printed UPDATE count.
