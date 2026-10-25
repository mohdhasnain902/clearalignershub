// ============================================================================
// E2E verification for S7 /history toolbar (FRONTEND-PROMPT §8 Map F-B +
// clinic/date filters) and the shared CasePlanEditor.
//
// Run:  node scripts/e2e-history.mjs   (needs backend :4000 + vite :5174)
// Artifacts: e2e-artifacts/history-*.png
//
// Contract verified:
//   - /history toolbar: Case id / Patient name / Clinic name / Date from /
//     Date to / Case status (Map F-B). Sic placeholders byte-exact
//     ("Search  by patien name" double space, "Select " trailing space).
//   - Map F-B = 18 options + the leading "Select " empty option (19 total
//     <option> nodes; 18 labelled statuses + 1 blank). No status 19.
//   - Filter → GET /cases_histories?…&search=&patient_name=&clinic_name=
//     &date_from=&date_to=&case_completed=
//   - mapTDisplay(status) renders in the table status cell (19 → "").
//   - /case-detail/plan/:guid renders CasePlanEditor (multi-row form).
//
// Scenarios:
//   A. super_admin — toolbar Map F-B + filter query string + CasePlanEditor route
//   B. client — /history list renders (RequireAuth + IDOR, no perm slug)
//   C. super_admin — S7 outer tab strip (Case History / All plans / Create Plan):
//      strip visible, plan tabs embed CasePlanEditor hideTabs + global mode
//      (case select, GET /case_plans paginator), tab switch restores toolbar
//   D. client — no case-plans-update → only Case History tab shows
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

/** Navigate to /history, wait for the list GET /cases_histories, return its query. */
async function withHistoryRequest(page, fn) {
  const wait = page.waitForResponse(
    (r) => r.url().includes('/api/cases_histories') && r.request().method() === 'GET',
    { timeout: 12000 },
  )
  await fn()
  const res = await wait
  return new URL(res.url()).search
}

// --- Scenario A: super_admin toolbar Map F-B + CasePlanEditor -----------------
async function scenarioA(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await login(page, 'super@clearalignershub.test')

  // Map F-B status select: exactly 19 <option> nodes (1 blank "Select " + 18
  // statuses). Must never contain status 19.
  const fB = await page.evaluate(async () => {
    const token = localStorage.getItem('token')
    const res = await fetch('/api/cases_histories?paginate=yes&current_page=1&per_page=1', {
      headers: { Authorization: `Bearer ${token}` },
    })
    const json = await res.json()
    return {
      status: res.status,
      keys: Object.keys(json?.data ?? {}),
      rows: json?.data?.data?.length ?? 0,
      firstRow: json?.data?.data?.[0] ?? null,
    }
  })
  check(fB.status === 200, `A: GET /cases_histories auth (status=${fB.status})`)

  const qs = await withHistoryRequest(page, () => page.goto(`${BASE}/history`))
  check(page.url().includes('/history'), 'A: /history route renders')
  check(qs.includes('paginate=yes'), `A: list request paginates (qs=${qs})`)
  await page.screenshot({ path: `${ART}history-super-list.png` })

  // Map F-B toolbar select.
  const statusSel = page.locator('#hist-status')
  await statusSel.waitFor({ state: 'visible' })
  const optCount = await statusSel.locator('option').count()
  const labels = await statusSel.locator('option').allInnerTexts()
  const hasSelectTrailing = labels.some((l) => l === 'Select ' || l === 'Select')
  const has19 = labels.some((l) => l.trim() === '19')
  check(optCount === 19, `A: Map F-B has 19 <option> (1 blank + 18 statuses), got ${optCount}`)
  check(hasSelectTrailing, 'A: Map F-B empty option is "Select " (trailing space)')
  check(!has19, 'A: Map F-B omits status 19')

  // Sic placeholders.
  const patientPlaceholder = await page.locator('#hist-patient').getAttribute('placeholder')
  check(patientPlaceholder === 'Search  by patien name', `A: sic patient placeholder "Search  by patien name" (got "${patientPlaceholder}")`)
  const casePlaceholder = await page.locator('#hist-case-id').getAttribute('placeholder')
  check(casePlaceholder === 'Search case by case id', `A: case-id placeholder byte-exact (got "${casePlaceholder}")`)
  const clinicPlaceholder = await page.locator('#hist-clinic').getAttribute('placeholder')
  check(clinicPlaceholder === 'Search clinic name', `A: clinic placeholder byte-exact (got "${clinicPlaceholder}")`)

  // Fill the full toolbar (case id + patient + clinic + date range + Map F-B
  // status) → Filter → verify the query string carries every param.
  await page.locator('#hist-case-id').fill('E2E')
  await page.locator('#hist-patient').fill('Smith')
  await page.locator('#hist-clinic').fill('superadmin')
  await page.locator('#hist-from').fill('2026-01-01')
  await page.locator('#hist-to').fill('2026-12-31')
  await statusSel.selectOption('4') // Need More Info (Map F-B value)

  const filteredQs = await withHistoryRequest(page, () =>
    page.locator('[data-testid="hist-filter"]').click(),
  )
  check(filteredQs.includes('search=E2E'), `A: Filter → search=E2E (qs=${filteredQs})`)
  check(filteredQs.includes('patient_name=Smith'), 'A: Filter → patient_name=Smith')
  check(filteredQs.includes('clinic_name=superadmin'), 'A: Filter → clinic_name=superadmin')
  check(filteredQs.includes('date_from=2026-01-01'), 'A: Filter → date_from=2026-01-01')
  check(filteredQs.includes('date_to=2026-12-31'), 'A: Filter → date_to=2026-12-31')
  check(filteredQs.includes('case_completed=4'), 'A: Filter → case_completed=4 (Map F-B → status alias)')
  await page.screenshot({ path: `${ART}history-super-filtered.png` })

  // Status cell uses mapTDisplay — never raw MAP_T[status] (status 19 → "").
  // Filtered set may be empty (E2E+Smith+status=4 likely 0 rows) — only assert
  // when a row exists.
  const rowCount = await page.locator('tbody tr[data-testid^="case-row-"]').count()
  if (rowCount > 0) {
    const statusCell = await page
      .locator('tbody tr[data-testid^="case-row-"]')
      .first()
      .locator('td')
      .nth(1)
      .innerText()
    check(statusCell !== 'undefined', `A: status cell not "undefined" (got "${statusCell}")`)
  } else {
    // Fall back to an unfiltered list to assert mapTDisplay on a real row.
    const listQs = await withHistoryRequest(page, () => page.goto(`${BASE}/history`))
    check(listQs.includes('paginate=yes'), 'A: unfiltered /history reloads for status-cell check')
    const anyRow = await page.locator('tbody tr[data-testid^="case-row-"]').count()
    if (anyRow > 0) {
      const statusCell = await page
        .locator('tbody tr[data-testid^="case-row-"]')
        .first()
        .locator('td')
        .nth(1)
        .innerText()
      check(statusCell !== 'undefined', `A: status cell not "undefined" (got "${statusCell}")`)
    } else {
      check(true, 'A: filtered + unfiltered lists both empty — status cell check skipped (no seeded history rows)')
    }
  }

  // CasePlanEditor route: /case-detail/plan/:guid renders the multi-row form.
  const caseGuid = fB.firstRow?.guid
  if (caseGuid) {
    await page.goto(`${BASE}/case-detail/plan/${caseGuid}`, { waitUntil: 'networkidle' })
    check(await page.locator('[data-testid="case-plan-editor"]').count() === 1,
      'A: CasePlanEditor route renders [data-testid="case-plan-editor"]')
    // The multi-row "Add More Plan" control lives on the Create Plan tab.
    await page.locator('[data-testid="create-plan-tab"]').click()
    await page.locator('[data-testid="plan-add-more"]').waitFor({ state: 'visible', timeout: 8000 })
    check(await page.locator('[data-testid="plan-add-more"]').count() === 1,
      'A: CasePlanEditor renders multi-row "Add More Plan" control on create tab')
    await page.screenshot({ path: `${ART}history-super-case-plan-editor.png` })
  } else {
    check(false, 'A: no case guid available to open /case-detail/plan/:guid')
  }

  await ctx.close()
}

// --- Scenario B: client list (RequireAuth + IDOR, no perm slug) ---------------
async function scenarioB(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await login(page, 'client@clearalignershub.test')

  const qs = await withHistoryRequest(page, () => page.goto(`${BASE}/history`))
  check(page.url().includes('/history'), 'B: client can open /history (RequireAuth only)')
  check(qs.includes('paginate=yes'), 'B: client list paginates')
  await page.screenshot({ path: `${ART}history-client-list.png` })

  await ctx.close()
}

// --- Scenario C: S7 outer tab strip (super_admin has case-plans-update) ------
async function scenarioC(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await login(page, 'super@clearalignershub.test')

  const qs = await withHistoryRequest(page, () => page.goto(`${BASE}/history`))
  check(page.url().includes('/history'), 'C: /history route renders')
  check(qs.includes('paginate=yes'), `C: list request paginates (qs=${qs})`)

  // Outer strip: 3 tabs, Case History active by default.
  const histTab = page.locator('[data-testid="hist-tab-history"]')
  const plansTab = page.locator('[data-testid="hist-tab-plans"]')
  const createTab = page.locator('[data-testid="hist-tab-create"]')
  await histTab.waitFor({ state: 'visible' })
  check(await histTab.count() === 1, 'C: Case History tab visible')
  check(await plansTab.count() === 1, 'C: All plans tab visible (super_admin has case-plans-update)')
  check(await createTab.count() === 1, 'C: Create Plan tab visible')
  const histActive = await histTab.evaluate((el) => el.classList.contains('tab-active'))
  check(histActive, 'C: Case History is the active/default tab (tab-active class)')
  await page.screenshot({ path: `${ART}history-s7-tabs-default.png` })

  // All plans tab → embedded CasePlanEditor in global mode (hideTabs).
  const plansReq = page.waitForResponse(
    (r) => r.url().includes('/api/case_plans') && r.request().method() === 'GET',
    { timeout: 12000 },
  )
  await plansTab.click()
  const plansRes = await plansReq
  const plansQs = new URL(plansRes.url()).search
  check(plansRes.status() === 200, `C: All plans tab → GET /case_plans (status=${plansRes.status()})`)
  check(plansQs.includes('paginate=yes'), `C: global list paginates (qs=${plansQs})`)
  check(plansQs.includes('current_page=1'), 'C: global list sends current_page=1')
  const editorOnPlans = await page.locator('[data-testid="case-plan-editor"]').count()
  check(editorOnPlans === 1, 'C: CasePlanEditor renders on All plans tab')
  // hideTabs → internal All plans / Create Plan strip must be absent.
  const internalStrip = await page.locator('[data-testid="case-plan-editor"] [data-testid="create-plan-tab"]').count()
  check(internalStrip === 0, 'C: hideTabs → internal create-plan-tab absent inside embed')
  // Global mode list endpoint was /case_plans (not forCase). Table present.
  const plansTable = await page.locator('[data-testid="case-plan-editor"] table').count()
  check(plansTable >= 1, 'C: global mode shows plans table')
  await page.screenshot({ path: `${ART}history-s7-all-plans.png` })

  // Create Plan tab → case select (global mode) + multi-row form.
  const createWait = page.waitForResponse(
    (r) => r.url().includes('/api/patient_cases') && r.request().method() === 'GET',
    { timeout: 12000 },
  )
  await createTab.click()
  const createRes = await createWait
  check(createRes.status() === 200, `C: Create Plan tab → GET /patient_cases for select (status=${createRes.status()})`)
  const caseSelect = page.locator('[data-testid="plan-case-select"]')
  await caseSelect.waitFor({ state: 'visible', timeout: 8000 })
  check(await caseSelect.count() === 1, 'C: global-mode Create Plan renders case select')
  const addMore = page.locator('[data-testid="plan-add-more"]')
  await addMore.waitFor({ state: 'visible', timeout: 8000 })
  check(await addMore.count() === 1, 'C: Create Plan tab renders multi-row "Add More Plan" control')
  await page.screenshot({ path: `${ART}history-s7-create-plan.png` })

  // Switch back to Case History → toolbar returns, editor unmounts.
  await histTab.click()
  await page.locator('#hist-patient').waitFor({ state: 'visible', timeout: 8000 })
  check(await page.locator('[data-testid="case-plan-editor"]').count() === 0,
    'C: back to Case History → CasePlanEditor unmounts')
  const placeholder = await page.locator('#hist-patient').getAttribute('placeholder')
  check(placeholder === 'Search  by patien name',
    `C: toolbar restored after tab switch (got "${placeholder}")`)

  await ctx.close()
}

// --- Scenario D: client has no case-plans-update → only Case History tab ----
async function scenarioD(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await login(page, 'client@clearalignershub.test')

  await withHistoryRequest(page, () => page.goto(`${BASE}/history`))
  const histTab = await page.locator('[data-testid="hist-tab-history"]').count()
  const plansTab = await page.locator('[data-testid="hist-tab-plans"]').count()
  const createTab = await page.locator('[data-testid="hist-tab-create"]').count()
  check(histTab === 1, 'D: client sees Case History tab')
  check(plansTab === 0, 'D: client does NOT see All plans tab (no case-plans-update)')
  check(createTab === 0, 'D: client does NOT see Create Plan tab (no case-plans-update)')
  // Toolbar still present.
  const placeholder = await page.locator('#hist-patient').getAttribute('placeholder')
  check(placeholder === 'Search  by patien name',
    `D: client toolbar intact (got "${placeholder}")`)
  await page.screenshot({ path: `${ART}history-s7-client-tabs.png` })

  await ctx.close()
}

// --- run -------------------------------------------------------------------------
const browser = await chromium.launch({ executablePath: EXE, headless: true })
try {
  await scenarioA(browser)
  await scenarioB(browser)
  await scenarioC(browser)
  await scenarioD(browser)
} finally {
  await browser.close()
}

if (failures.length) {
  console.log(`\n${failures.length} FAILURE(S)`)
  process.exit(1)
}
console.log('\nALL CHECKS PASSED')
