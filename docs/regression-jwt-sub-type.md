# Regression — JWT `sub` claim type mismatch (Phase 2, 2026-10-12)

## What broke
`GET /api/user/get_user_from_token` returned 401 with a *valid* login token. Cascaded into 8 failing auth tests (bootstrap, password update, profile-pic).

## Root cause
`signAccessToken` signed `sub` as a **number** (`jwt.sign({ sub: userId, ... })`); `verifyAccessToken` required `typeof payload.sub === "string"` (JWT spec: `sub` must be string) → verify returned `null` → `requireAuth` 401.

## Fix
`src/lib/auth.ts`: sign `sub: String(userId)`; verify already parsed `Number(payload.sub)`.

## Test
`npm test` (tests/auth.test.ts): 19/19 pass, incl. "bootstrap returns user + roles + 80 permissions" and garbage-token 401.

## Lesson
When verify-side type-checks claims, the sign side must produce spec-shaped values — never assume symmetric number/string handling in `jsonwebtoken`. Check claim types on BOTH sides at sign time.
