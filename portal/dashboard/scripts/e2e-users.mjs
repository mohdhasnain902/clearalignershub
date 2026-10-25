// ============================================================================
// E2E verification for §10 list parity on /users — search + sortable headers
// (FRONTEND-PROMPT §10; handoff item: "users sort/search e2e").
//
// Run:  node scripts/e2e-users.mjs  (needs backend :4000 + vite :5174)
// Artifacts: e2e-artifacts/users-*.png
//
// Contract verified (CrudListPage basePath "user" → testids user-*):
//   - Search box + Filter → GET /api/users?...&search=<q> narrows SERVER-SIDE
//     (userFilters: username/first/last/email, case-insensitive contains)
//   - Sortable headers (Id, Name→first_name, Email→email) cycle
//     asc → desc → unsorted; qs carries sort_by=<key>&order=<dir> (whitelisted
//     in routes/users.ts SORT — no raw input reaches Prisma)
//   - Clear button restores the unfiltered baseline total/rows
//
// Scenario A: super_admin (users-list perm) — search ×2, clear, sort cycle.
// DB ground truth at writing (14 active users): search 'demo-staff-3' → 1 row,
// 'clearalignershub.test' → 2 rows (super@ + client@). Baseline total is read
// dynamically, never hardcoded.
// ============================================================================
import { createRequire } from 'node:module'
import fs from 'node:fs'

const require = createRequire(import.meta.url)
const { chromium } = require('/home/arcore/.npm-global/lib/node_modules/omniroute/node_modules/playwright-core')

const BASE = 'http://localhost:5174'
const EXE = '/home/arcore/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome'
const ART = new URL('../e2e-artifacts/', import.meta.url).pathname
fs.mkdirSync(ART, { recursive: true })

const PASS = 'E2eShellPass123!'
const failures = []
const check = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'} — ${msg}`)
  if (!cond) failures.push(msg)
}

async function login(page, identifier) {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
  await page.locator('input.input').first().fill(identifier)
  await page.locator('input[type="password"]').fill(PASS)
  await page.locator('button:has-text("SIGN IN")').click()
  await page.waitForURL('**/dashboard', { timeout: 15000 })
  await page.locator('aside').waitFor({ state: 'visible' })
}

/** Run `fn` while waiting for the users LIST GET; return qs + envelope total. */
async function withUsersRequest(page, fn) {
  const wait = page.waitForResponse(
    (r) => r.request().method() === 'GET' && new URL(r.url()).pathname === '/api/users',
    { timeout: 12000 },
  )
  await fn()
  const res = await wait
  // Wire shape: { message: "OK", data: { data: rows[], total, last_page… }, status }
  const json = await res.json().catch(() => null)
  return { qs: new URL(res.url()).search, total: json?.data?.total }
}

/** Block until tbody has exactly n data rows. */
const expectRows = (page, n) =>
  page.waitForFunction(
    (want) => document.querySelectorAll('tbody tr[data-testid^="user-row-"]').length === want,
    n,
    { timeout: 12000 },
  )

/** First-name of each visible row (Name cell = "<first> <last>", col 2 after Id). */
const firstNames = (page) =>
  page.$$eval('tbody tr[data-testid^="user-row-"] td:nth-child(2)', (tds) =>
    tds.map((td) => td.textContent.trim().split(/\s+/)[0]),
  )

const sorted = (names, dir) =>
  names.every((n, i) => i === 0 || names[i - 1].localeCompare(n, 'en') * dir <= 0)

async function scenarioA(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await login(page, 'super@clearalignershub.test')

  await page.goto(`${BASE}/users`, { waitUntil: 'networkidle' })
  await page.locator('[data-testid="user-table"]').waitFor({ state: 'visible' })
  await page.locator('tbody tr[data-testid^="user-row-"]').first().waitFor({ state: 'visible' })

  // Baseline: read total from the paginator label (14 at writing, never pinned).
  const info = await page.locator('[data-testid="user-page-info"]').innerText()
  const baselineTotal = Number(info.match(/\((\d+) total\)/)?.[1] ?? 0)
  const baselineRows = await page.locator('tbody tr[data-testid^="user-row-"]').count()
  check(baselineTotal > 0, `A: baseline total parses from page-info (${baselineTotal})`)
  check(baselineRows === Math.min(10, baselineTotal), `A: baseline rows = min(per_page 10, total) — got ${baselineRows}`)
  await page.screenshot({ path: `${ART}users-baseline.png`, fullPage: true })

  // --- Search 1: username needle → exactly one row (server-side) -----------
  await page.locator('[data-testid="user-search"]').fill('demo-staff-3')
  const s1 = await withUsersRequest(page, () => page.locator('[data-testid="user-filter"]').click())
  check(s1.qs.includes('search=demo-staff-3'), `A: Filter puts search on the wire (${s1.qs})`)
  check(s1.total === 1, `A: search=demo-staff-3 total === 1 (got ${s1.total})`)
  await expectRows(page, 1)
  const row1 = await page.locator('tbody tr[data-testid^="user-row-"]').innerText()
  check(row1.includes('demo-staff-3'), 'A: single row is demo-staff-3 (username/email match)')
  await page.screenshot({ path: `${ART}users-search-username.png`, fullPage: true })

  // --- Search 2: email-domain needle → two rows (not a single-key fluke) ---
  await page.locator('[data-testid="user-search"]').fill('clearalignershub.test')
  const s2 = await withUsersRequest(page, () => page.locator('[data-testid="user-filter"]').click())
  check(s2.qs.includes('search=clearalignershub.test'), 'A: second search on the wire')
  check(s2.total === 2, `A: search=clearalignershub.test total === 2 (got ${s2.total})`)
  await expectRows(page, 2)
  const rows2 = await page.locator('tbody tr[data-testid^="user-row-"]').allInnerTexts()
  check(rows2.some((r) => r.includes('super@clearalignershub.test')), 'A: super@ row present')
  check(rows2.some((r) => r.includes('client@clearalignershub.test')), 'A: client@ row present')
  await page.screenshot({ path: `${ART}users-search-email.png`, fullPage: true })

  // --- Clear → baseline restored ------------------------------------------
  const clr = await withUsersRequest(page, () => page.locator('[data-testid="user-search-clear"]').click())
  check(!clr.qs.includes('search='), `A: clear drops search param (${clr.qs})`)
  check(clr.total === baselineTotal, `A: clear restores baseline total (${clr.total} === ${baselineTotal})`)
  await expectRows(page, baselineRows)

  // --- Sort: Name → first_name asc → desc → unsorted ------------------------
  const asc = await withUsersRequest(page, () => page.locator('[data-testid="user-sort-first_name"]').click())
  check(asc.qs.includes('sort_by=first_name') && asc.qs.includes('order=asc'), `A: sort asc on the wire (${asc.qs})`)
  const namesAsc = await firstNames(page)
  check(sorted(namesAsc, 1), `A: first_name column ascending (${namesAsc.join(',')})`)
  check((await page.locator('[data-testid="user-sort-first_name"]').innerText()).includes('▲'), 'A: asc marker ▲ on Name header')
  await page.screenshot({ path: `${ART}users-sort-asc.png`, fullPage: true })

  const desc = await withUsersRequest(page, () => page.locator('[data-testid="user-sort-first_name"]').click())
  check(desc.qs.includes('sort_by=first_name') && desc.qs.includes('order=desc'), `A: sort desc on the wire (${desc.qs})`)
  const namesDesc = await firstNames(page)
  check(sorted(namesDesc, -1), `A: first_name column descending (${namesDesc.join(',')})`)
  check((await page.locator('[data-testid="user-sort-first_name"]').innerText()).includes('▼'), 'A: desc marker ▼ on Name header')
  await page.screenshot({ path: `${ART}users-sort-desc.png`, fullPage: true })

  // Third click → unsorted: params gone, default backend order (id asc).
  const unsort = await withUsersRequest(page, () => page.locator('[data-testid="user-sort-first_name"]').click())
  check(!unsort.qs.includes('sort_by=') && !unsort.qs.includes('order='), `A: third click un-sorts (no params, got ${unsort.qs})`)
  await expectRows(page, baselineRows)
  const ids = await page.$$eval('tbody tr[data-testid^="user-row-"] td:nth-child(1)', (tds) =>
    tds.map((td) => Number(td.textContent.trim())),
  )
  check(ids.every((n, i) => i === 0 || ids[i - 1] <= n), `A: default order = id ascending (${ids.join(',')})`)
  await page.screenshot({ path: `${ART}users-sort-unsorted.png`, fullPage: true })

  await ctx.close()
}

// --- Main -------------------------------------------------------------------
const browser = await chromium.launch({ executablePath: EXE, headless: true })
try {
  await scenarioA(browser)
} finally {
  await browser.close()
}

if (failures.length) {
  console.error(`\n${failures.length} FAILURE(S)`)
  process.exit(1)
}
console.log('\nALL CHECKS PASSED')
