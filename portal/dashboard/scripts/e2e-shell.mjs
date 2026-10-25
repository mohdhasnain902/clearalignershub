// ============================================================================
// E2E verification for the app shell (FRONTEND-PROMPT §3 + §11 badge rules).
//
// Run:  node scripts/e2e-shell.mjs   (needs backend :4000 + vite :5174 up)
// Uses playwright-core from the global omniroute install (no dashboard deps).
// Artifacts: e2e-artifacts/*.png
//
// Scenarios:
//   A. super_admin @1440x900 — full sidebar groups, account line
//      "Super Admin (super_admin)", §11 badge = notifications_admin_count
//      (seeded unread row → chip shows "1"), collapse toggle persists,
//      sidebar navigation works.
//   B. client @390x844 — off-canvas drawer, hidden admin sections/items
//      (Users/Roles/Permissions/Teams/Sub clients/Reset Password absent),
//      visible: Dashboard, My cases, Completed Cases, History, Create New
//      Case (client holds patient-cases-store), badge count 0 (no chip),
//      drawer closes on navigation.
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

// Readable text of the sidebar (labels only; title tooltips excluded).
const asideText = (page) => page.locator('aside').innerText()

// --- Scenario A: super_admin, desktop ---------------------------------------
async function scenarioA(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await login(page, 'super@clearalignershub.test')

  const text = await asideText(page)
  // Section heads use .label (uppercase styling) — compare case-insensitively.
  const lower = text.toLowerCase()
  check(lower.includes('user management'), 'A: "User management" section head renders')
  check(lower.includes('case management'), 'A: "Case management" section head renders')
  check(lower.includes('actions'), 'A: "Actions" section head renders')
  for (const label of ['Dashboard', 'Users', 'Roles', 'Permissions', 'Teams', 'My cases', 'Completed Cases', 'Sub clients', 'History']) {
    check(text.includes(label), `A: nav item "${label}" visible for super_admin`)
  }
  check(text.includes('Super Admin (super_admin)'), 'A: account line "{full_name} ({role_name})"')
  check(text.includes('Reset Password'), 'A: Reset Password action visible (super_admin)')
  check(text.includes('Create New Case'), 'A: Create New Case action visible')
  check(text.includes('Logout'), 'A: Logout action visible')

  // §11 badge: seeded unread admin notification → chip shows exactly "1".
  const badge = page.locator('aside [class*="--red"]')
  check((await badge.count()) === 1, 'A: exactly one badge chip inside sidebar')
  check((await badge.first().innerText()) === '1', 'A: badge count = notifications_admin_count (1)')

  // Sidebar navigation keeps the shell and swaps the outlet.
  await page.locator('aside a[href="/cases"]').click()
  await page.waitForURL('**/cases', { timeout: 10000 })
  check((await page.locator('aside').count()) === 1, 'A: sidebar persists after navigation')
  await page.screenshot({ path: `${ART}super-desktop-cases.png` })

  // Collapse → labels hidden + persisted; expand restores.
  await page.locator('button[aria-label="Collapse sidebar"]').click()
  await page.waitForTimeout(300)
  const collapsedText = await asideText(page)
  check(!collapsedText.includes('Roles') && !collapsedText.includes('Completed Cases'), 'A: labels hidden when collapsed (icon rail)')
  check((await page.evaluate(() => window.localStorage.getItem('cah_nav_collapsed'))) === '1', 'A: collapse state persisted to localStorage')
  await page.screenshot({ path: `${ART}super-desktop-collapsed.png` })
  await page.locator('button[aria-label="Expand sidebar"]').click()
  await page.waitForTimeout(300)
  check((await asideText(page)).includes('Roles'), 'A: labels restored after expand')

  await page.screenshot({ path: `${ART}super-desktop-expanded.png` })
  await ctx.close()
}

// --- Scenario B: client, mobile drawer --------------------------------------
async function scenarioB(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const page = await ctx.newPage()
  await login(page, 'client@clearalignershub.test')

  // Off-canvas below lg (drawer hidden until menu tapped).
  const rect = () => page.locator('aside').evaluate((el) => el.getBoundingClientRect().left)
  check((await rect()) <= -100, 'B: sidebar off-canvas on mobile before menu tap')
  await page.screenshot({ path: `${ART}client-mobile-closed.png` })

  await page.locator('button[aria-label="Open navigation"]').click()
  await page.waitForTimeout(350)
  check(Math.abs(await rect()) < 1, 'B: drawer opens on menu tap')

  const text = await asideText(page)
  for (const label of ['Dashboard', 'My cases', 'Completed Cases', 'History', 'Create New Case', 'Test Client (client)']) {
    check(text.includes(label), `B: "${label}" visible for client`)
  }
  for (const hidden of ['Users', 'Roles', 'Permissions', 'Teams', 'Sub clients', 'Reset Password']) {
    check(!text.includes(hidden), `B: "${hidden}" hidden for client (no slug / no admin gates)`)
  }
  check((await page.locator('aside [class*="--red"]').count()) === 0, 'B: no badge chip for client (count 0)')
  check((await page.locator('header [class*="--red"]').count()) === 0, 'B: no badge chip in mobile top bar either')
  await page.screenshot({ path: `${ART}client-mobile-drawer.png` })

  // Drawer closes on navigation (effect on location.pathname).
  await page.locator('aside a[href="/cases"]').click()
  await page.waitForURL('**/cases', { timeout: 10000 })
  await page.waitForTimeout(350)
  check((await rect()) <= -100, 'B: drawer auto-closes after navigating')
  await page.screenshot({ path: `${ART}client-mobile-after-nav.png` })
  await ctx.close()
}

// --- run ---------------------------------------------------------------------
const browser = await chromium.launch({ executablePath: EXE, headless: true })
try {
  await scenarioA(browser)
  await scenarioB(browser)
} catch (err) {
  check(false, `unexpected error: ${err.message}`)
} finally {
  await browser.close()
}

console.log(`\n${failures.length === 0 ? 'ALL PASS' : `${failures.length} FAILURE(S)`}`)
if (failures.length) failures.forEach((f) => console.log(`  ✗ ${f}`))
process.exit(failures.length ? 1 : 0)
