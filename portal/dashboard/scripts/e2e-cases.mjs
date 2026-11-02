// ============================================================================
// E2E verification for the S5 cases list (FRONTEND-PROMPT §6 + blueprint §7.2).
//
// Run:  node scripts/e2e-cases.mjs   (needs backend :4000 + vite :5174 up
//                                     AND the S5 seed: npx tsx prisma/seed-cases-s5.ts)
// Uses playwright-core from the global omniroute install (no dashboard deps).
// Artifacts: e2e-artifacts/cases-*.png
//
// Seed matrix (12 rows S5-001..S5-012; DEFAULT page order = bucket order
// 2026-10-20: b0 status1 (001) → b1 urgent (006, 011 — 011 is 2d old so sits
// after 006) → b2 modification (012, 005) → b3 status {7,10} (010, 009) →
// b4 rest (008, 007, 004, 003, 002); createdAt desc inside every bucket.
// 005 is mod → b2 (not status-15 b3); 011 is urgent → b1 (not status-9 b3)):
//   id     status Map-B label                  clinic      planner
//   012    2      In Planning                  superadmin  null
//   011    9      Pending Step Files           superadmin  Test Client   (created 2d ago)
//   010    10     Pending Container files      superadmin  Test Client   (NaN expected_time → 0h red)
//   009    7      Pending Ortho Check          superadmin  Test Client
//   008    19     Case Canceled                superadmin  null
//   007    18     Case completed               superadmin  null
//   006    16     Unknown (absent from MAP_B)  superadmin  Test Client   (expired → 0h)
//   005    15     Approve Plan                 superadmin  Test Client
//   004    4      Need More Info               superadmin  Test Client
//   003    5      Case Updated by Ortho        superadmin  null
//   002    3      Ready for QA                 superadmin  Test Client
//   001    1      New Case                     superadmin  Test Client
// Quick-filter counts: All=12, Urgent=3 (001/006/011), Mods=2 (005/012),
//   NeedMoreInfo=1 (004), UpdatedByOrtho=1 (003).
// Client (id 390) IDOR scope = createdBy OR clientId OR subClient → sees
//   S5-001/004/012 only (planner assignment does NOT grant list scope, D19).
//
// Scenarios:
//   A. super_admin — sic placeholders byte-exact, 5 quick-filter labels, 11
//      headers, Map B labels (incl. 16→Unknown), countdown color classes,
//      clinic/planner cells, action hrefs, paginator (5→10→20, prev/next,
//      range labels), Map F-A 17 options ('Select ' trailing space + 15/19),
//      toolbar Filter presets (patient/clinic/type/status select/dates),
//      route /cases/15 → status param, search filters server-side (§10), empty state.
//   B. client — 3 scoped rows, F-A 15 options (no 15/19), planner 'null' row.
//   D. super_admin delete gate (2026-10-26): ephemeral DEL-GATE-* case →
//      Delete button present, confirm dialog message byte-parity, cancel
//      keeps the row, confirm deletes (toast + list narrows to empty state +
//      API list no longer returns it). Live DEL-GATE residue from crashed
//      runs is swept before scenario A so the 12-row pins stay intact.
//   E. post_processing — Create/View/Delete hidden, Edit shown, no error panel.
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
const API = 'http://localhost:4000/api'
const SUPER = 'super@clearalignershub.test'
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
}

// --- API helpers (scenario D needs to create/sweep ephemeral cases) --------
/** POST /login → bearer token (same contract as e2e-stl-files.mjs). */
async function apiLogin(identifier) {
  const r = await fetch(`${API}/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: identifier, password: PASS }),
  })
  const b = await r.json()
  if (r.status !== 200 || !b.data?.token) throw new Error(`api login failed: ${JSON.stringify(b)}`)
  return b.data.token
}

/** GET <API path> with bearer token → { status, body }. */
async function apiGet(pathName, token) {
  const r = await fetch(`${API}${pathName}`, { headers: { authorization: `Bearer ${token}` } })
  return { status: r.status, body: await r.json() }
}

/** DELETE <API path> with bearer token → status. */
async function apiDelete(pathName, token) {
  const r = await fetch(`${API}${pathName}`, { method: 'DELETE', headers: { authorization: `Bearer ${token}` } })
  return r.status
}

/** Rows matching a case-id search prefix (live rows only). */
async function searchRows(token, term) {
  const { body } = await apiGet(`/patient_cases?search=${encodeURIComponent(term)}&per_page=50`, token)
  return body?.data?.data ?? body?.data ?? []
}

/**
 * Delete live DEL-GATE-* rows left behind by a crashed scenario D run.
 * Must run BEFORE scenario A: a lingering live row would break the 12-row
 * count pins (All=12 etc.). Soft-deleted residue is invisible to lists and
 * its ids never collide (timestamp-unique), so only live rows are swept.
 */
async function sweepDelResidue() {
  const token = await apiLogin(SUPER)
  const rows = await searchRows(token, 'DEL-GATE-')
  let swept = 0
  for (const r of rows) {
    if (typeof r.case_id === 'string' && r.case_id.startsWith('DEL-GATE-')) {
      await apiDelete(`/patient_cases/${r.guid}`, token)
      swept++
    }
  }
  if (swept) console.log(`swept ${swept} live DEL-GATE-* residue row(s) from a prior run`)
}

/** Run `fn`, return the query string of the GET /api/patient_cases it fired. */
async function withListRequest(page, fn) {
  const wait = page.waitForResponse(
    (r) => r.url().includes('/api/patient_cases') && r.request().method() === 'GET',
    { timeout: 12000 },
  )
  await fn()
  const res = await wait
  return new URL(res.url()).search
}

/** Block until the tbody has exactly `n` data rows (0 = empty-state path). */
async function expectRows(page, n) {
  await page.waitForFunction(
    (want) => document.querySelectorAll('tbody tr[data-testid^="case-row-"]').length === want,
    n,
    { timeout: 12000 },
  )
}

/** Row locator for one seeded case (Case Id cell is exact text). */
// Case Id cell wraps the id in an <a> link to /case-detail/:guid. Playwright's
// :text-is() attributes text to the innermost element, so td:text-is("S5-001")
// matches 0 (the <a> owns the text) — match the <a>, fall back to plain td.
const row = (page, caseId) =>
  page.locator(`tbody tr:has(td a:text-is("${caseId}"), td:text-is("${caseId}"))`)

/** Read the 11 cells of one row as trimmed textContent array. */
async function cells(page, caseId) {
  return row(page, caseId)
    .locator('td')
    .evaluateAll((tds) => tds.map((td) => td.textContent.trim()))
}

/** Map B expectation for every seeded status (blueprint §7.2). */
const MAP_B = {
  'S5-001': 'New Case',
  'S5-002': 'Ready for QA',
  'S5-003': 'Case Updated by Ortho', // quirk: capital-U vs canonical 'updated'
  'S5-004': 'Need More Info',
  'S5-005': 'Approve Plan', // quirk: Map B spelling of status 15
  'S5-006': 'Unknown', // status 16 absent from MAP_B (§11.4 Q1)
  'S5-007': 'Case completed',
  'S5-008': 'Case Canceled', // quirk: Map B spelling of status 19
  'S5-009': 'Pending Ortho Check',
  'S5-010': 'Pending Container files',
  'S5-011': 'Pending Step Files',
  'S5-012': 'In Planning',
}

// Rows whose countdown pins to the clamp floor (expired or NaN expected_time).
const ZERO_ROWS = ['S5-006', 'S5-007', 'S5-008', 'S5-010', 'S5-011']
// Remaining-time colour buckets (start/expected offsets from the seed).
const COLOR_ROWS = {
  'S5-001': 'red-time', // ~1h left (8h expected, started 7h ago)
  'S5-002': 'yellow-time', // ~11h
  'S5-004': 'green-time', // ~22h
  'S5-005': 'red-time', // ~4h
  'S5-009': 'yellow-time', // ~10h
  'S5-012': 'yellow-time', // ~15h
}
const PLANNER_NULL = ['S5-003', 'S5-007', 'S5-008', 'S5-012']
const CREATOR_NAME = 'superadmin' // user 389 username → Clinic column
const PLANNER_NAME = 'Test Client' // user 390 firstName+lastName

const HEADERS = [
  'Case Id', 'Case Status', 'Remaining Time', 'Case Category', 'Patient Name',
  'Patient Email', 'Gender', 'Case Created', 'Clinic', 'Planner', 'Action',
]

const QUICK = [
  { testid: 'quick-all', label: 'All cases', qs: '', rows: 12 },
  { testid: 'quick-urgent', label: 'Urgent cases', qs: 'is_prority_cases=1', rows: 3 },
  { testid: 'quick-mods', label: 'Cases Modifications', qs: 'is_modification_cases=1', rows: 2 },
  { testid: 'quick-nmi', label: 'Need More Info', qs: 'case_completed=4', rows: 1 },
  { testid: 'quick-ubo', label: 'Updated By Ortho', qs: 'case_completed=5', rows: 1 },
]

// --- Scenario A: super_admin -----------------------------------------------
async function scenarioA(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await login(page, 'super@clearalignershub.test')

  // Initial load — skeleton shows first, then the table (§1).
  await page.goto(`${BASE}/cases/`, { waitUntil: 'networkidle' })
  await page.locator('[data-testid="cases-table"]').waitFor({ state: 'visible', timeout: 15000 })
  await expectRows(page, 5) // default per_page=5, 12 total → 5 rows on page 1

  // --- Toolbar: sic placeholders BYTE-verbatim (§6) -----------------------
  const ph = await page.evaluate(() =>
    ['search-case-id', 'search-patient', 'search-clinic'].map(
      (id) => document.querySelector(`[data-testid="${id}"]`).getAttribute('placeholder'),
    ),
  )
  check(ph[0] === 'Search case by case id', `A: placeholder 1 exact (got "${ph[0]}")`)
  check(ph[1] === 'Search  by patien name', `A: placeholder 2 sic double-space (got "${ph[1]}")`)
  check(ph[2] === 'Search clinic name', `A: placeholder 3 exact (got "${ph[2]}")`)

  // --- Quick-filter labels BYTE-verbatim -----------------------------------
  for (const q of QUICK) {
    const text = await page.locator(`[data-testid="${q.testid}"]`).evaluate((el) => el.textContent)
    check(text === q.label, `A: quick filter label "${q.label}" byte-exact (got "${text}")`)
  }

  // --- Table headers: 11, exact order --------------------------------------
  const headers = await page.locator('[data-testid="cases-table"] thead th').evaluateAll((ths) =>
    ths.map((th) => th.textContent.trim()),
  )
  check(
    headers.length === 11 && headers.every((h, i) => h === HEADERS[i]),
    `A: 11 headers exact order (got ${JSON.stringify(headers)})`,
  )

  // --- Footer: range + per-page control (§1) --------------------------------
  check(
    (await page.locator('[data-testid="cases-range"]').innerText()) === '1-5 of 12',
    'A: footer range "1-5 of 12" at default per_page=5',
  )
  const sizes = await page.locator('[data-testid="cases-per-page"] option').evaluateAll((os) =>
    os.map((o) => o.textContent.trim()),
  )
  check(sizes.join(',') === '5,10,20,50,100', `A: rows-per-page options 5/10/20/50/100 (got ${sizes.join(',')})`)
  check(await page.locator('[data-testid="cases-prev"]').isDisabled(), 'A: Prev disabled on page 1')

  // --- Expand to all 12 rows (per_page=20) ---------------------------------
  await withListRequest(page, () => page.locator('[data-testid="cases-per-page"]').selectOption('20'))
  await expectRows(page, 12)
  check(
    (await page.locator('[data-testid="cases-range"]').innerText()) === '1-12 of 12',
    'A: range "1-12 of 12" after per_page=20',
  )
  check(await page.locator('[data-testid="cases-prev"]').isDisabled(), 'A: Prev still disabled (single page)')
  check(await page.locator('[data-testid="cases-next"]').isDisabled(), 'A: Next disabled on last page')

  // --- §10 bucket default order (2026-10-20) --------------------------------
  // No sort params sent → API returns bucket order (see header seed matrix);
  // pins bucketOf + createdAt desc tiebreak end-to-end on first paint.
  const defaultOrder = await page
    .locator('[data-testid="cases-table"] tbody tr td:first-child')
    .evaluateAll((tds) => tds.map((td) => td.textContent.trim()))
  // Order pinned in this file's header seed matrix (createdAt desc inside each
  // bucket; the S5 seed staggers createdAt by 1min so the tiebreak is real).
  const EXPECTED_DEFAULT = [
    'S5-001', 'S5-006', 'S5-011', 'S5-012', 'S5-005', 'S5-010',
    'S5-009', 'S5-008', 'S5-007', 'S5-004', 'S5-003', 'S5-002',
  ]
  check(
    defaultOrder.join(',') === EXPECTED_DEFAULT.join(','),
    `A: default bucket order (got ${defaultOrder.join(',')})`,
  )
  await page.screenshot({ path: `${ART}cases-super-all.png`, fullPage: true })

  // --- Per-row parity: Map B, countdown, clinic, planner, action links -----
  for (const [caseId, expectedStatus] of Object.entries(MAP_B)) {
    const r = row(page, caseId)
    check((await r.count()) === 1, `A: ${caseId} row renders`)
    const c = await cells(page, caseId)
    check(c[1] === expectedStatus, `A: ${caseId} Map B "${expectedStatus}" (got "${c[1]}")`)

    // Countdown: shape always Xh Ym Zs; colour class per seed bucket; the
    // clamp-floor rows pin to exactly '0h 0m 0s' (expired / NaN fail-soft).
    const cd = await r.locator('[data-testid^="case-countdown-"] span')
    const cdText = (await cd.innerText()).trim()
    const cdClass = (await cd.getAttribute('class')) ?? ''
    check(/^\d+h \d+m \d+s$/.test(cdText), `A: ${caseId} countdown shape "${cdText}"`)
    if (ZERO_ROWS.includes(caseId)) {
      check(cdText === '0h 0m 0s', `A: ${caseId} expired/NaN clamps to "0h 0m 0s" (got "${cdText}")`)
      check(cdClass.includes('red-time'), `A: ${caseId} 0h → red-time (got "${cdClass}")`)
    }
    if (COLOR_ROWS[caseId]) {
      check(cdClass.includes(COLOR_ROWS[caseId]), `A: ${caseId} → ${COLOR_ROWS[caseId]} (got "${cdClass}")`)
    }

    // Clinic = created_user.username (always 389 in the seed → never literal null).
    check(c[8] === CREATOR_NAME, `A: ${caseId} Clinic "${CREATOR_NAME}" (got "${c[8]}")`)
    // Planner = "First Last" or literal 'null'.
    const wantPlanner = PLANNER_NULL.includes(caseId) ? 'null' : PLANNER_NAME
    check(c[9] === wantPlanner, `A: ${caseId} Planner "${wantPlanner}" (got "${c[9]}")`)

    // Case Created: `ddd, MMM DD YYYY` date-only (time dropped 2026-10-26).
    check(
      /^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{2} \d{4}$/.test(c[7]),
      `A: ${caseId} Case Created format (got "${c[7]}")`,
    )

    // Action links carry the row guid (View removed 2026-10-26 → only Edit remains).
    const guid = (await r.getAttribute('data-testid')).replace('case-row-', '')
    const hrefs = await r.locator('td').nth(10).locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
    check(hrefs.length === 1, `A: ${caseId} exactly one action link (Edit), got ${hrefs.length}`)
    check(hrefs[0] === `/update-case/${guid}`, `A: ${caseId} Edit → /update-case/${guid}`)
  }

  // Category concat: seed uses 'Aligner : {Initial|Refinement|Retainer}'.
  check((await cells(page, 'S5-002'))[3] === 'Aligner : Refinement', 'A: S5-002 category "Aligner : Refinement"')
  check((await cells(page, 'S5-004'))[3] === 'Aligner : Retainer', 'A: S5-004 category "Aligner : Retainer"')

  // --- Map F-A status select: 18 options for super_admin (Select + 17), sic 'Select ', 15 + 19 present --
  const fa = await page.locator('[data-testid="select-status"] option').evaluateAll((os) =>
    os.map((o) => ({ value: o.value, label: o.textContent })),
  )
  check(fa.length === 18, `A: Map F-A 18 options for super_admin (Select + 17 statuses, got ${fa.length})`)
  check(fa[0].label === 'Select ', `A: F-A first label "Select " trailing space (got "${fa[0].label}")`)
  check(fa.some((o) => o.value === '15' && o.label === 'Approved Plan'), 'A: F-A has 15 "Approved Plan"')
  check(fa.some((o) => o.value === '19' && o.label === 'Canceled Case'), 'A: F-A has 19 "Canceled Case"')
  check(!fa.some((o) => o.value === '16' || o.value === '17'), 'A: F-A omits 16/17 (§11.4 Q1)')

  // --- Paginator: next → page 2 → back ------------------------------------
  await page.locator('[data-testid="cases-per-page"]').selectOption('5')
  await expectRows(page, 5)
  await withListRequest(page, () => page.locator('[data-testid="cases-next"]').click())
  await expectRows(page, 5)
  check(
    (await page.locator('[data-testid="cases-range"]').innerText()) === '6-10 of 12',
    'A: page 2 range "6-10 of 12"',
  )
  check(await page.locator('[data-testid="cases-prev"]').isEnabled(), 'A: Prev enabled on page 2')
  await withListRequest(page, () => page.locator('[data-testid="cases-next"]').click())
  await expectRows(page, 2)
  check(
    (await page.locator('[data-testid="cases-range"]').innerText()) === '11-12 of 12',
    'A: page 3 range "11-12 of 12"',
  )
  await withListRequest(page, () => page.locator('[data-testid="cases-prev"]').click())
  await expectRows(page, 5)
  check(
    (await page.locator('[data-testid="cases-range"]').innerText()) === '6-10 of 12',
    'A: Prev returns to "6-10 of 12"',
  )

  // --- Quick filters: param presets + row counts --------------------------
  // Paginator test above left per_page=5; reset to 20 so counts reflect totals.
  await page.locator('[data-testid="cases-per-page"]').selectOption('20')
  await expectRows(page, 12)
  for (const q of QUICK) {
    const qs = await withListRequest(page, () => page.locator(`[data-testid="${q.testid}"]`).click())
    await expectRows(page, q.rows)
    check(qs.includes(q.rows === 12 ? 'current_page=1' : q.qs), `A: quick "${q.label}" request has ${q.qs || 'no preset'} (got ${qs})`)
    if (q.qs) {
      check(!qs.includes('patient_name='), `A: quick "${q.label}" clears other filters`)
    }
    const range = await page.locator('[data-testid="cases-range"]').innerText()
    check(range === `1-${q.rows} of ${q.rows}`, `A: quick "${q.label}" range "1-${q.rows} of ${q.rows}" (got "${range}")`)
  }
  await page.screenshot({ path: `${ART}cases-super-quick.png`, fullPage: true })

  // --- Toolbar Filter presets (L(1, search, routeSeg, …)) ------------------
  // Patient name contains → 1 row.
  await page.locator('[data-testid="search-patient"]').fill('Patient One')
  const qsPatient = await withListRequest(page, () => page.locator('[data-testid="filter-btn"]').click())
  await expectRows(page, 1)
  check(qsPatient.includes('patient_name=Patient'), 'A: Filter sends patient_name')
  check(qsPatient.includes('is_prority_cases=&') || qsPatient.endsWith('is_prority_cases='), 'A: Filter clears is_prority_cases to ""')
  check((await cells(page, 'S5-001'))[0] === 'S5-001', 'A: patient_name filter returns S5-001')

  // Clinic contains → 3 owning-client rows (001/004/012).
  await page.locator('[data-testid="search-patient"]').fill('')
  await page.locator('[data-testid="search-clinic"]').fill('Test Clinic')
  await withListRequest(page, () => page.locator('[data-testid="filter-btn"]').click())
  await expectRows(page, 3)
  for (const id of ['S5-001', 'S5-004', 'S5-012']) {
    check((await row(page, id).count()) === 1, `A: clinic filter keeps ${id}`)
  }

  // Case type exact-match.
  await page.locator('[data-testid="search-clinic"]').fill('')
  await page.locator('[data-testid="select-case-type"]').selectOption('(5-5)')
  await withListRequest(page, () => page.locator('[data-testid="filter-btn"]').click())
  await expectRows(page, 1)
  check((await row(page, 'S5-002').count()) === 1, 'A: case_type (5-5) → S5-002 only')

  // Status select (Map F-A) → case_completed param → status alias.
  await page.locator('[data-testid="select-case-type"]').selectOption('')
  await page.locator('[data-testid="select-status"]').selectOption('3')
  await withListRequest(page, () => page.locator('[data-testid="filter-btn"]').click())
  await expectRows(page, 1)
  check((await row(page, 'S5-002').count()) === 1, 'A: F-A status 3 → S5-002 (Ready for QA)')

  // Date range: yesterday..tomorrow includes every row except S5-011 (created 2d ago).
  await page.locator('[data-testid="select-status"]').selectOption('')
  const yday = new Date(Date.now() - 24 * 3600_000).toISOString().slice(0, 10)
  const tday = new Date(Date.now() + 24 * 3600_000).toISOString().slice(0, 10)
  await page.locator('[data-testid="date-from"]').fill(yday)
  await page.locator('[data-testid="date-to"]').fill(tday)
  await withListRequest(page, () => page.locator('[data-testid="filter-btn"]').click())
  await expectRows(page, 11)
  check((await row(page, 'S5-011').count()) === 0, 'A: date_from excludes S5-011 (created 2d ago)')
  await page.screenshot({ path: `${ART}cases-super-dates.png`, fullPage: true })

  // --- §10 list parity: `search` filters server-side (gap pin flipped) -----
  // caseFilters now carries the `search` clause (case id OR patient name,
  // case-insensitive): Filter puts it on the wire AND the list narrows to the
  // single matching case. Was a pinned gap before (backend ignored the param).
  await page.locator('[data-testid="date-from"]').fill('')
  await page.locator('[data-testid="date-to"]').fill('')
  await page.locator('[data-testid="search-case-id"]').fill('S5-002')
  const qsSearch = await withListRequest(page, () => page.locator('[data-testid="filter-btn"]').click())
  check(qsSearch.includes('search=S5-002'), 'A: Filter puts search on the wire')
  await expectRows(page, 1)
  check((await row(page, 'S5-002').count()) === 1, 'A: search=S5-002 narrows the list to that case')
  check((await row(page, 'S5-001').count()) === 0, 'A: non-matching case is filtered out server-side')
  await page.screenshot({ path: `${ART}cases-super-search.png`, fullPage: true })

  // --- §10 list parity: sortable headers (asc → desc → unsorted) ------------
  // Wire: sort_by=<key>&order=<dir> on GET /api/patient_cases, ▲/▼ marker on
  // the active header, third click strips both params (backend BUCKET default
  // returns: status 1 → urgent → modification → status {7,9,10,15} → rest,
  // newest first — FP §10, 2026-10-20). Action column = static (pinned §10).
  const caseIdCol = async () =>
    page
      .locator('[data-testid="cases-table"] tbody tr td:first-child')
      .evaluateAll((tds) => tds.map((td) => td.textContent.trim()))
  const asc1 = await withListRequest(page, () => page.locator('[data-testid="cases-sort-case_id"]').click())
  check(asc1.includes('sort_by=case_id') && asc1.includes('order=asc'), `A: sort asc on the wire (${asc1})`)
  const idsAsc = await caseIdCol()
  check(
    idsAsc.join(',') === [...idsAsc].sort().join(','),
    `A: Case Id column ascending (${idsAsc.slice(0, 3).join(',')}…)`,
  )
  check(
    (await page.locator('[data-testid="cases-sort-case_id"]').innerText()).includes('▲'),
    'A: asc marker ▲ on Case Id header',
  )
  await page.screenshot({ path: `${ART}cases-super-sort-asc.png`, fullPage: true })

  const desc1 = await withListRequest(page, () => page.locator('[data-testid="cases-sort-case_id"]').click())
  check(desc1.includes('sort_by=case_id') && desc1.includes('order=desc'), `A: sort desc on the wire (${desc1})`)
  const idsDesc = await caseIdCol()
  check(
    idsDesc.join(',') === [...idsAsc].reverse().join(','),
    `A: Case Id column descending (${idsDesc.slice(0, 3).join(',')}…)`,
  )
  check(
    (await page.locator('[data-testid="cases-sort-case_id"]').innerText()).includes('▼'),
    'A: desc marker ▼ on Case Id header',
  )
  await page.screenshot({ path: `${ART}cases-super-sort-desc.png`, fullPage: true })

  const unsort = await withListRequest(page, () => page.locator('[data-testid="cases-sort-case_id"]').click())
  check(
    !unsort.includes('sort_by=') && !unsort.includes('order='),
    `A: third click un-sorts (no sort params, got ${unsort})`,
  )
  check(
    !(await page.locator('[data-testid="cases-sort-case_id"]').innerText()).match(/[▲▼]/),
    'A: marker cleared after un-sort',
  )
  // Scalar whitelist visible: status/name/category/created_at headers exist.
  for (const k of ['status', 'case_category', 'name', 'created_at']) {
    check(
      (await page.locator(`[data-testid="cases-sort-${k}"]`).count()) === 1,
      `A: sortable header ${k} renders`,
    )
  }
  // Static (non-scalar / action) headers must NOT be sortable buttons.
  check(
    (await page.locator('th:has-text("Action") button').count()) === 0,
    'A: Action column header is static (no sort button)',
  )
  check(
    (await page.locator('th:has-text("Clinic") button').count()) === 0,
    'A: Clinic column header is static (relation sort pinned deviation)',
  )
  await page.screenshot({ path: `${ART}cases-super-sort-unsorted.png`, fullPage: true })

  // --- Empty state (§1 CTA) -------------------------------------------------
  await page.locator('[data-testid="search-case-id"]').fill('')
  await page.locator('[data-testid="search-patient"]').fill('ZZZNOPE')
  await withListRequest(page, () => page.locator('[data-testid="filter-btn"]').click())
  await page.locator('[data-testid="cases-empty"]').waitFor({ state: 'visible', timeout: 10000 })
  const empty = await page.locator('[data-testid="cases-empty"]').innerText()
  check(empty.includes('No cases yet'), 'A: empty state renders "No cases yet"')
  await page.screenshot({ path: `${ART}cases-super-empty.png`, fullPage: true })
  await page.locator('[data-testid="search-patient"]').fill('')
  await withListRequest(page, () => page.locator('[data-testid="filter-btn"]').click())
  await expectRows(page, 12) // per_page is still 20 from the quick-filter reset

  // --- Route segment /cases/15 → `status` param (tile nav) -----------------
  await page.goto(`${BASE}/cases/15`, { waitUntil: 'networkidle' })
  await expectRows(page, 1)
  check((await row(page, 'S5-005').count()) === 1, 'A: /cases/15 → status=15 → S5-005 only')
  check((await cells(page, 'S5-005'))[1] === 'Approve Plan', 'A: /cases/15 row shows Map B "Approve Plan"')

  // Route reset back to the unfiltered list for the next scenario's baseline.
  await page.goto(`${BASE}/cases/`, { waitUntil: 'networkidle' })
  await expectRows(page, 5)
  await ctx.close()
}

// --- Scenario B: client (IDOR scope + F-A role gate) -----------------------
async function scenarioB(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await login(page, 'client@clearalignershub.test')

  await page.goto(`${BASE}/cases/`, { waitUntil: 'networkidle' })
  await page.locator('[data-testid="cases-table"]').waitFor({ state: 'visible', timeout: 15000 })
  // Scope D19: clientId=390 → S5-001/004/012 only (planner rows do NOT leak).
  await expectRows(page, 3)
  check(
    (await page.locator('[data-testid="cases-range"]').innerText()) === '1-3 of 3',
    'B: client range "1-3 of 3" (scoped total)',
  )
  for (const id of ['S5-001', 'S5-004', 'S5-012']) {
    check((await row(page, id).count()) === 1, `B: client sees own ${id}`)
  }
  check((await row(page, 'S5-002').count()) === 0, 'B: client does NOT see non-owned S5-002')
  check((await row(page, 'S5-006').count()) === 0, 'B: planner-assigned-only S5-006 not leaked')

  // Map F-A role gate: 15 options, no 15/19 (blueprint §11.4 Q2).
  const fa = await page.locator('[data-testid="select-status"] option').evaluateAll((os) =>
    os.map((o) => ({ value: o.value, label: o.textContent })),
  )
  check(fa.length === 16, `B: Map F-A 16 options for client (Select + 15 statuses, got ${fa.length})`)
  check(fa[0].label === 'Select ', `B: F-A first label "Select " trailing space (got "${fa[0].label}")`)
  check(!fa.some((o) => o.value === '15'), 'B: F-A hides 15 (Approved Plan) from client')
  check(!fa.some((o) => o.value === '19'), 'B: F-A hides 19 (Canceled Case) from client')
  check(fa.some((o) => o.value === '18'), 'B: F-A keeps 18 (Case completed) for client')

  // Planner cell: 001/004 assigned → "Test Client"; 012 unassigned → literal 'null'.
  check((await cells(page, 'S5-001'))[9] === PLANNER_NAME, 'B: S5-001 planner "Test Client"')
  check((await cells(page, 'S5-012'))[9] === 'null', 'B: S5-012 planner literal "null"')
  await page.screenshot({ path: `${ART}cases-client.png`, fullPage: true })
  await ctx.close()
}

// --- Scenario D: super_admin Delete gate (positive path, 2026-10-26) -------
// The negative half (post_processing must NOT see the button) lives in
// scenario E. Here an ephemeral DEL-GATE-* case proves the full flow:
// button renders (patient-cases-delete) → dialog message byte-parity →
// cancel keeps the row → confirm soft-deletes (toast + refetch + API list).
// Ephemeral id prefix (not S5-/DEMO-): the case is created and destroyed
// inside this scenario, so the 12-row seed matrix never sees it.
async function scenarioD(browser) {
  console.log('== Scenario D (Delete gate positive path) ==')
  const token = await apiLogin(SUPER)
  const caseId = `DEL-GATE-${Date.now()}`

  // Create via API (store requires name + case_id; multipart like e2e-stl-files).
  const fd = new FormData()
  fd.set('name', 'Delete gate')
  fd.set('case_id', caseId)
  const r = await fetch(`${API}/patient_cases/store`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
    body: fd,
  })
  const rb = await r.json()
  const guid = rb?.data?.guid ?? rb?.data?.id
  check(
    (r.status === 200 || r.status === 201) && typeof guid === 'string' && guid.length > 0,
    `D: ephemeral ${caseId} created (${r.status}, guid=${guid ?? 'missing'})`,
  )
  if (!guid) return

  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  try {
    await login(page, SUPER)
    await page.goto(`${BASE}/cases/`, { waitUntil: 'networkidle' })
    await page.locator('[data-testid="cases-table"]').waitFor({ state: 'visible', timeout: 15000 })

    // Narrow the list to just the ephemeral row (Filter = search, §10).
    await page.locator('[data-testid="search-case-id"]').fill(caseId)
    await withListRequest(page, () => page.locator('[data-testid="filter-btn"]').click())
    await expectRows(page, 1)
    check((await row(page, caseId).count()) === 1, `D: search narrows to ${caseId}`)

    // Controls: Edit present, Delete button present for super_admin.
    const rrow = row(page, caseId)
    check((await rrow.locator('a:has-text("Edit")').count()) === 1, 'D: row Edit shown')
    const delBtn = rrow.locator(`button[data-testid="case-delete-${guid}"]`)
    check((await delBtn.count()) === 1, 'D: row Delete button present (patient-cases-delete)')

    // Cancel path: dialog message byte-parity, confirm-no keeps the row.
    await delBtn.click()
    await page.locator('[data-testid="confirm-overlay"]').waitFor({ state: 'visible', timeout: 5000 })
    const msg = await page.locator('[data-testid="confirm-message"]').innerText()
    check(msg === `Delete case ${caseId}?`, `D: confirm message byte-parity [got="${msg}"]`)
    await page.locator('[data-testid="confirm-no"]').click()
    await page.locator('[data-testid="confirm-overlay"]').waitFor({ state: 'hidden', timeout: 5000 })
    await expectRows(page, 1)
    check((await row(page, caseId).count()) === 1, 'D: confirm-no keeps the row')

    // Confirm path: DELETE 200 → toast → refetch narrows to the empty state.
    const delWait = page.waitForResponse(
      (res) => res.url().includes(`/api/patient_cases/${guid}`) && res.request().method() === 'DELETE',
      { timeout: 12000 },
    )
    await delBtn.click()
    await page.locator('[data-testid="confirm-yes"]').click()
    const delRes = await delWait
    check(delRes.status() === 200, `D: DELETE ${caseId} → ${delRes.status()} (want 200)`)
    await page.locator('text=Case deleted').first().waitFor({ state: 'visible', timeout: 8000 })
    check(true, 'D: toast "Case deleted" shown')
    await expectRows(page, 0) // search filter still applied → list narrows to nothing
    await page.locator('[data-testid="cases-empty"]').waitFor({ state: 'visible', timeout: 10000 })
    check(true, 'D: empty state renders after delete (search still applied)')

    // Server truth: the row is soft-deleted — no longer in the live list.
    const left = await searchRows(token, caseId)
    check(left.length === 0, `D: API list no longer returns ${caseId} (live rows=${left.length})`)
    await page.screenshot({ path: `${ART}cases-delete-gate.png`, fullPage: true })
  } finally {
    await ctx.close()
  }

  // Safety net: if the confirm flow above failed post-create, the ephemeral
  // row must not survive this run (it would break future 12-row pins).
  const residue = await searchRows(token, caseId)
  for (const r of residue) {
    if (r.case_id === caseId) await apiDelete(`/patient_cases/${r.guid}`, token)
  }
}

// --- Scenario E: post_processing RBAC negative (fewer controls, no errors) --
// post_processing role has patient-cases-list/detail/update but NOT
// store/delete → Create New Case + nothing destructive; rows keep Edit
// (View removed 2026-10-26 — detail reached by row click, gated by canView).
// Gating must hide controls (not 403/blank-page) — mirrors requirePermission.
async function scenarioE(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await login(page, 'demo-post@demo.test')

  await page.goto(`${BASE}/cases/`, { waitUntil: 'networkidle' })
  await page.locator('[data-testid="cases-table"]').waitFor({ state: 'visible', timeout: 15000 })
  const n = await page.locator('tbody tr[data-testid^="case-row-"]').count()
  check(n > 0, `E: post_processing sees case rows (got ${n})`)
  check(
    (await page.locator('[data-testid="cases-create"]').count()) === 0,
    'E: Create New Case hidden (no patient-cases-store)',
  )
  const first = page.locator('tbody tr[data-testid^="case-row-"]').first()
  check(
    (await first.locator('a:has-text("View")').count()) === 0,
    'E: row View link absent (View link removed; detail via row click, gated by patient-cases-detail)',
  )
  check((await first.locator('a:has-text("Edit")').count()) === 1, 'E: row Edit shown (patient-cases-update)')
  // Delete is a <button data-testid=case-delete-{guid}>, not an <a>.
  check(
    (await first.locator('button[data-testid^="case-delete-"]').count()) === 0,
    'E: row Delete hidden (no patient-cases-delete)',
  )
  check(
    (await page.locator('[data-testid="cases-error"]').count()) === 0,
    'E: no error panel — gated UI renders, request is allowed',
  )
  await page.screenshot({ path: `${ART}cases-post-rbac.png`, fullPage: true })
  await ctx.close()
}

// --- Main -------------------------------------------------------------------
const browser = await chromium.launch({ executablePath: EXE, headless: true })
try {
  // Sweep crashed-run DEL-GATE residue first — scenario A pins exact counts.
  await sweepDelResidue()
  await scenarioA(browser)
  await scenarioB(browser)
  await scenarioE(browser)
  await scenarioD(browser) // runs last: creates + destroys its own ephemeral row
} finally {
  await browser.close()
}

if (failures.length) {
  console.error(`\n${failures.length} FAILURE(S)`)
  process.exit(1)
}
console.log('\nALL CHECKS PASSED')
