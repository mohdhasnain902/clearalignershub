// ============================================================================
// E2E verification for S8 Notifications + Reset Password (FRONTEND §11 + §2).
//
// Run:  node scripts/e2e-notifications.mjs  (needs backend :4000 + vite :5174)
// Artifacts: e2e-artifacts/*.png
//
// Scenarios:
//   A. super_admin @1440x900 — /notifications list, seeded unread row visible,
//      Mark all as read clears badge + flips row to Read, re-seeds badge
//      (shell suite expects count=1), /reset-password wrong-current → 422
//      toast stays on page, correct-current → success → /login, login with
//      new password, restore original password so later suites stay green.
//   B. client @390x844 — /notifications reachable (auth-only, no slug),
//      list loads; /reset-password blocked by 403 panel (no reset-password
//      perm).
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
const NEW_PASS = 'S8TempPass456!'
const failures = []
const check = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'} — ${msg}`)
  if (!cond) failures.push(msg)
}

async function login(page, identifier, password = PASS) {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
  await page.locator('input.input').first().fill(identifier)
  await page.locator('input[type="password"]').fill(password)
  await page.locator('button:has-text("SIGN IN")').click()
  await page.waitForURL('**/dashboard', { timeout: 15000 })
  await page.locator('aside').waitFor({ state: 'visible' })
}

/** Re-seed the badge notification the shell suite expects (count=1).
 *  Called after scenarioA restores the original password.
 *  First marks all existing rows read (no delete endpoint), then creates
 *  exactly one fresh unread "E2E badge seed" row for user 389.
 *  NOTE: backend has only express.json() (no multer) — store accepts JSON,
 *  not multipart, despite the Laravel-parity FormData tolerance claim. */
async function reseedBadge(browser) {
  const ctx = await browser.newContext()
  const page = await ctx.newPage()
  await login(page, 'super@clearalignershub.test', PASS)
  const result = await page.evaluate(async () => {
    const token = localStorage.getItem('token')
    const auth = { Authorization: `Bearer ${token}` }
    // Clear any leftover unread rows first (no DELETE endpoint — mark-read only).
    await fetch('/api/notifications_read_all', { method: 'POST', headers: auth })
    const res = await fetch('/api/notifications/store', {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'E2E badge seed',
        body: 'Seed for shell suite badge count=1',
        url_action: '',
        user_id: 389,
      }),
    })
    return res.status
  })
  check(result === 200 || result === 201, `reseed badge notification via POST /notifications/store (status ${result})`)
  await ctx.close()
}

// --- Scenario A: super_admin -------------------------------------------------
async function scenarioA(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await login(page, 'super@clearalignershub.test')

  // Navigate to /notifications via sidebar (badge chip links there).
  await page.locator('aside a[href="/notifications"]').click()
  await page.waitForURL('**/notifications', { timeout: 10000 })
  check((await page.locator('[data-testid="notif-table"]').count()) === 1, 'A: /notifications table renders')

  // Seeded row from earlier run (or this run) — badge seed should be present.
  // Wait for the first row to render (avoid count() race during list load).
  const rows = page.locator('[data-testid^="notif-row-"]')
  await rows.first().waitFor({ state: 'visible', timeout: 10000 })
  const rowCount = await rows.count()
  check(rowCount >= 1, `A: at least one notification row (got ${rowCount})`)
  const firstRowText = await rows.first().innerText()
  check(firstRowText.includes('E2E badge seed'), 'A: seeded "E2E badge seed" row visible')
  check(firstRowText.includes('Unread'), 'A: seeded row shows "Unread"')
  await page.screenshot({ path: `${ART}super-notifications-list.png` })

  // Mark all as read → badge disappears, rows flip to Read.
  await page.locator('[data-testid="notif-mark-all"]').click()
  await page.waitForTimeout(800) // toast + list refresh
  check((await page.locator('aside [class*="--red"]').count()) === 0, 'A: badge chip gone after Mark all as read')
  const afterText = await rows.first().innerText()
  check(afterText.includes('Read'), 'A: row flips to "Read" after Mark all as read')
  await page.screenshot({ path: `${ART}super-notifications-read.png` })

  // Reset password — wrong current → 422 toast, stay on page.
  await page.goto(`${BASE}/reset-password`, { waitUntil: 'networkidle' })
  check((await page.locator('[data-testid="reset-pw-form"]').count()) === 1, 'A: /reset-password form renders for super_admin')
  await page.locator('[data-testid="reset-current"]').fill('WrongPass999!')
  await page.locator('[data-testid="reset-new"]').fill(NEW_PASS)
  await page.locator('[data-testid="reset-confirm"]').fill(NEW_PASS)
  await page.locator('[data-testid="reset-submit"]').click()
  await page.waitForTimeout(600)
  const errToast = page.locator('[role="alert"]', { hasText: 'Current password is incorrect' })
  check((await errToast.count()) >= 1, 'A: wrong current password → "Current password is incorrect" toast')
  check(page.url().includes('/reset-password'), 'A: stays on /reset-password after failed update')
  await page.screenshot({ path: `${ART}super-reset-wrong.png` })

  // Correct current → success → /login.
  await page.locator('[data-testid="reset-current"]').fill(PASS)
  await page.locator('[data-testid="reset-new"]').fill(NEW_PASS)
  await page.locator('[data-testid="reset-confirm"]').fill(NEW_PASS)
  await page.locator('[data-testid="reset-submit"]').click()
  await page.waitForURL('**/login', { timeout: 10000 })
  check(page.url().includes('/login'), 'A: success → redirect to /login (D9 token cleared)')
  await page.screenshot({ path: `${ART}super-reset-success-login.png` })

  // Login with new password works.
  await login(page, 'super@clearalignershub.test', NEW_PASS)
  check(page.url().includes('/dashboard'), 'A: login with new password succeeds')

  // Restore original password so later suites stay green.
  await page.goto(`${BASE}/reset-password`, { waitUntil: 'networkidle' })
  await page.locator('[data-testid="reset-current"]').fill(NEW_PASS)
  await page.locator('[data-testid="reset-new"]').fill(PASS)
  await page.locator('[data-testid="reset-confirm"]').fill(PASS)
  await page.locator('[data-testid="reset-submit"]').click()
  await page.waitForURL('**/login', { timeout: 10000 })
  check(page.url().includes('/login'), 'A: original password restored (redirect to /login)')

  await ctx.close()
}

// --- Scenario B: client, mobile ---------------------------------------------
async function scenarioB(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const page = await ctx.newPage()
  await login(page, 'client@clearalignershub.test')

  // /notifications is auth-only (no permission slug) — list should load.
  await page.goto(`${BASE}/notifications`, { waitUntil: 'networkidle' })
  check((await page.locator('[data-testid="notif-table"]').count()) === 1, 'B: /notifications reachable for client (auth-only)')
  // Client has no unread seeded rows → "No notifications" empty state.
  const empty = page.locator('td:has-text("No notifications")')
  check((await empty.count()) >= 1, 'B: client sees "No notifications" empty state (no rows seeded for client)')
  await page.screenshot({ path: `${ART}client-notifications.png` })

  // /reset-password gated by reset-password slug → 403 panel.
  await page.goto(`${BASE}/reset-password`, { waitUntil: 'networkidle' })
  const denied = page.locator('text=403 — Access denied')
  check((await denied.count()) === 1, 'B: /reset-password shows 403 panel for client (no reset-password perm)')
  check(await page.locator('code:has-text("reset-password")').count() === 1, 'B: 403 panel names the missing slug')
  await page.screenshot({ path: `${ART}client-reset-403.png` })

  await ctx.close()
}

// --- run ---------------------------------------------------------------------
const browser = await chromium.launch({ executablePath: EXE, headless: true })
try {
  await scenarioA(browser)
  await reseedBadge(browser) // shell suite expects badge count=1
  await scenarioB(browser)
} catch (err) {
  check(false, `unexpected error: ${err.message}`)
} finally {
  await browser.close()
}

console.log(`\n${failures.length === 0 ? 'ALL PASS' : `${failures.length} FAILURE(S)`}`)
if (failures.length) failures.forEach((f) => console.log(`  ✗ ${f}`))
process.exit(failures.length ? 1 : 0)
