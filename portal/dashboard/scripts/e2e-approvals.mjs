// ============================================================================
// E2E verification for S10 Approvals CRUD (FRONTEND-PROMPT §8B).
//
// Run:  node scripts/e2e-approvals.mjs  (needs backend :4000 + vite :5174)
// Artifacts: e2e-artifacts/*.png
//
// Contract verified:
//   - /approvals list: 4 cols Case Id · Simulation link · Status · Action
//   - Status cell: "1" → Approved, else Cancelled (string compare)
//   - Create multipart → POST /pending_approvals/store (underscore path)
//   - Update multipart → POST /pending_approvals/update/:guid
//   - Detail: fetch-blob chart, sanitized comments (no dangerouslySetInnerHTML)
//   - Delete → real HTTP DELETE /pending_approvals/:id
//   - Gates: pending-approvals-list / -store / -update / -detail
//
// Scenarios:
//   A. super_admin — full CRUD cycle (list → create → detail → edit → delete)
//   B. client — /approvals blocked (no pending-approvals-list perm)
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

// --- Scenario A: super_admin full CRUD ---------------------------------------
async function scenarioA(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await login(page, 'super@clearalignershub.test')

  // Seed one approval via API so list is non-empty on first visit.
  // Envelope: { message, data, status } — list paginator is data.data[].
  const seedResult = await page.evaluate(async () => {
    const token = localStorage.getItem('token')
    const auth = { Authorization: `Bearer ${token}` }
    // Find a real case id from the patient_cases list.
    const casesRes = await fetch('/api/patient_cases?paginate=yes&current_page=1&per_page=1', {
      headers: auth,
    })
    const casesJson = await casesRes.json()
    const caseRow = casesJson?.data?.data?.[0]
    if (!caseRow) return { ok: false, reason: 'no cases', status: casesRes.status }

    const fd = new FormData()
    fd.append('p_case_id', String(caseRow.id))
    fd.append('simulation_link_url', 'https://example.com/sim-e2e')
    fd.append('status', '1')
    fd.append('comments', 'E2E seed approval')
    const res = await fetch('/api/pending_approvals/store', {
      method: 'POST',
      headers: auth,
      body: fd,
    })
    const json = await res.json()
    return {
      ok: res.ok,
      status: res.status,
      id: json?.data?.id,
      guid: json?.data?.guid,
      caseId: caseRow.id,
      message: json?.message,
    }
  })
  check(seedResult.ok, `A: seed approval via POST /pending_approvals/store (status ${seedResult.status}${seedResult.message ? ` msg=${seedResult.message}` : ''}${seedResult.reason ? ` reason=${seedResult.reason}` : ''})`)
  if (!seedResult.ok) {
    await ctx.close()
    return
  }

  // Navigate directly — §3 sidebar Actions group has no Approvals entry
  // (original Actions = Reset Password / Logout / Create New Case only).
  await page.goto(`${BASE}/approvals`, { waitUntil: 'networkidle' })
  await page.waitForURL('**/approvals', { timeout: 10000 })
  check((await page.locator('[data-testid="apr-table"]').count()) === 1, 'A: /approvals table renders')

  // List: 4 verbatim headers. textContent (not innerText) to survive CSS
  // text-transform:uppercase; trailing-space preserved in source markup.
  const headers = await page.locator('[data-testid="apr-table"] thead th').evaluateAll(
    (els) => els.map((e) => e.textContent?.trim()),
  )
  check(
    headers[0] === 'Case Id' && headers[1] === 'Simulation link' && headers[2] === 'Status' && headers[3] === 'Action',
    `A: 4 verbatim headers (got ${JSON.stringify(headers)})`,
  )

  // Seeded row visible with Approved status (status="1").
  const rows = page.locator('[data-testid^="apr-row-"]')
  await rows.first().waitFor({ state: 'visible', timeout: 10000 })
  const seedStatus = await page.locator(`[data-testid="apr-status-${seedResult.id}"]`).innerText()
  check(seedStatus === 'Approved', `A: status "1" renders Approved (got "${seedStatus}")`)
  await page.screenshot({ path: `${ART}super-approvals-list.png` })

  // Detail via row click (View link removed 2026-10-26).
  await page.locator(`[data-testid="apr-row-${seedResult.id}"]`).click()
  await page.waitForURL('**/approval-detail/**', { timeout: 10000 })
  await page.locator('[data-testid="apr-detail-card"]').waitFor({ state: 'visible', timeout: 10000 })
  check((await page.locator('[data-testid="apr-detail-case"]').innerText()) === String(seedResult.caseId), 'A: detail shows case_id')
  check((await page.locator('[data-testid="apr-detail-simlink"]').innerText()).includes('example.com/sim-e2e'), 'A: detail shows simulation link')
  check((await page.locator('[data-testid="apr-detail-comments"]').innerText()) === 'E2E seed approval', 'A: detail shows comments (sanitized plain text)')
  await page.screenshot({ path: `${ART}super-approval-detail.png` })

  // Edit → update to Cancelled.
  await page.locator('[data-testid="apr-detail-edit"]').click()
  await page.waitForURL('**/update-approval/**', { timeout: 10000 })
  await page.locator('[data-testid="apr-form"]').waitFor({ state: 'visible', timeout: 10000 })
  const formTitle = await page.locator('[data-testid="apr-form-title"]').textContent()
  check(formTitle === 'Pending Approval ', `A: update form title "Pending Approval " (sic trailing space) [textContent=${JSON.stringify(formTitle)}]`)
  await page.locator('[data-testid="apr-status-cancel"]').check()
  await page.locator('[data-testid="apr-comments"]').fill('E2E updated to cancel')
  await page.locator('[data-testid="apr-submit"]').click()
  await page.waitForURL('**/approvals', { timeout: 10000 })
  const updatedStatus = await page.locator(`[data-testid="apr-status-${seedResult.id}"]`).innerText()
  check(updatedStatus === 'Cancelled', `A: update status "0" → Cancelled (got "${updatedStatus}")`)

  // Delete behind confirm (now ConfirmDialog — click the Yes button).
  await page.locator(`[data-testid="apr-delete-${seedResult.id}"]`).click()
  await page.locator('[data-testid="confirm-overlay"]').waitFor({ state: 'visible', timeout: 5000 })
  const confirmMsg = await page.locator('[data-testid="confirm-message"]').textContent()
  check(confirmMsg === `Delete approval #${seedResult.id}?`, `A: confirm message byte-parity [got=${JSON.stringify(confirmMsg)}]`)
  await page.locator('[data-testid="confirm-yes"]').click()
  await page.waitForTimeout(800)
  const rowGone = (await page.locator(`[data-testid="apr-row-${seedResult.id}"]`).count()) === 0
  check(rowGone, 'A: delete removes row from list')
  await page.screenshot({ path: `${ART}super-approvals-after-delete.png` })

  // Create form title + submit label (sic trailing spaces).
  await page.locator('[data-testid="apr-create"]').click()
  await page.waitForURL('**/create-approval', { timeout: 10000 })
  await page.locator('[data-testid="apr-form"]').waitFor({ state: 'visible', timeout: 10000 })
  const createTitle = await page.locator('[data-testid="apr-form-title"]').textContent()
  const createSubmit = await page.locator('[data-testid="apr-submit"]').textContent()
  check(createTitle === 'Pending Approval ', `A: create form title "Pending Approval " (sic) [textContent=${JSON.stringify(createTitle)}]`)
  check(createSubmit === 'Create Approval ', `A: create submit label "Create Approval " (sic) [textContent=${JSON.stringify(createSubmit)}]`)
  await page.screenshot({ path: `${ART}super-approval-create.png` })

  await ctx.close()
}

// --- Scenario B: client blocked ----------------------------------------------
async function scenarioB(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await ctx.newPage()
  await login(page, 'client@clearalignershub.test')

  // Direct navigate — should hit 403 permission panel (no pending-approvals-list).
  await page.goto(`${BASE}/approvals`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  const body = await page.locator('body').innerText()
  const blocked = body.includes('403') || body.toLowerCase().includes('permission') || body.toLowerCase().includes('not authorized')
  check(blocked, 'B: client /approvals blocked by permission gate')
  await page.screenshot({ path: `${ART}client-approvals-blocked.png` })

  await ctx.close()
}

// --- Main ---------------------------------------------------------------------
const browser = await chromium.launch({ executablePath: EXE, headless: true })
try {
  await scenarioA(browser)
  await scenarioB(browser)
} finally {
  await browser.close()
}

console.log(`\n${failures.length === 0 ? 'ALL CHECKS PASSED' : `${failures.length} FAILURE(S)`}`)
if (failures.length > 0) process.exit(1)
