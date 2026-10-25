// ============================================================================
// E2E verification for the §5 dashboard tile board (blueprint §7.6).
//
// Run:  node scripts/e2e-dashboard.mjs   (needs backend :4000 + vite :5174 up)
// Uses playwright-core from the global omniroute install (no dashboard deps).
// Artifacts: e2e-artifacts/dashboard-*.png
//
// Scenarios:
//   A. super_admin — exactly 17 tiles, every MAP_TILE label byte-verbatim
//      (incl. leading/trailing spaces), routes /cases/N (All → /cases/),
//      share = count/total*100 .toFixed(2)% math, icon go iff ≥50%,
//      tile click navigates.
//   B. client — 12 visible tiles (unguarded + client + post-group rows),
//      the 5 other-role rows absent (All cases / In Quality Check /
//      QC Rejected / Approved Plan / Canceled Case), labels verbatim.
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
  await page.locator('[data-testid="tile-all"], [data-testid="tile-1"]').first().waitFor({ state: 'visible' })
}

// Verbatim MAP_TILE labels (blueprint §7.6, byte-verified with cat -A).
// Key = tile testid suffix ("all" for the All cases tile).
const SUPER_LABELS = {
  all: ' All cases ',
  1: 'New Cases ',
  2: 'In Planning ',
  3: 'In Quality Check ',
  6: 'QC Rejected  ',
  4: 'On Hold ',
  7: 'Pending Ortho Check',
  8: 'Need Case modifications ',
  11: 'Step-Files Ready',
  10: 'Pending Container files',
  15: 'Approved Plan',
  19: 'Canceled Case',
  12: 'Container Files Ready',
  16: 'Direct printing files ready',
  9: 'Pending Step files',
  13: 'Need Stl File Modification',
  14: 'Need Container File Modifications',
}

// Client = unguarded(1) + client rows(2,4,7,8,11) + post group(10,12,16,9,13,14).
const CLIENT_VISIBLE = ['1', '2', '4', '7', '8', '11', '10', '12', '16', '9', '13', '14']
const CLIENT_HIDDEN = ['all', '3', '6', '15', '19']

// --- §5 role matrix (blueprint §7.6 "Visible to roles"; D1: 15/19 super only) ---
// Derive from the same TILES defs the SPA uses (UserDashboard.tsx).
const ROLE_TILE_SETS = {
  // key = demo email local-part; value = { visible: string[], hidden: string[] }
  // Keys are status ids as strings; 'all' = null-id All cases tile.
  'demo-planner@demo.test': {
    visible: ['1', '3', '6', '4', '8'],
    hidden: ['all', '2', '7', '11', '10', '15', '19', '12', '16', '9', '13', '14'],
  },
  'demo-qc@demo.test': {
    visible: ['1', '3', '6', '7', '8'],
    hidden: ['all', '2', '4', '11', '10', '15', '19', '12', '16', '9', '13', '14'],
  },
  'demo-post@demo.test': {
    visible: ['1', '11', '10', '12', '16', '9', '13', '14'],
    hidden: ['all', '2', '3', '6', '4', '7', '8', '15', '19'],
  },
  'demo-submit@demo.test': {
    visible: ['all', '1', '2', '3', '4', '7', '8', '11', '10', '12', '16', '9', '13', '14'],
    hidden: ['6', '15', '19'],
  },
  'demo-subuser@demo.test': {
    visible: ['1', '2', '4', '7', '8', '11', '10', '12', '16', '9', '13', '14'],
    hidden: ['all', '3', '6', '15', '19'],
  },
}

// Reads { count, share, icon } out of one rendered tile.
async function tileNumbers(page, key) {
  const tile = page.locator(`[data-testid="tile-${key}"]`)
  const count = parseInt((await tile.locator('span.tile-count').innerText()).trim(), 10)
  const share = (await tile.locator('span.font-mono').innerText()).trim()
  const icon = (await tile.locator('span.font-semibold').innerText()).trim()
  return { count, share, icon }
}

// --- Scenario A: super_admin -----------------------------------------------
async function scenarioA(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await login(page, 'super@clearalignershub.test')

  // Exactly 17 tiles (blueprint "17 tiles" = 16 status rows + All cases).
  const tiles = page.locator('[data-testid^="tile-"]:not([data-testid^="tile-label"])')
  check((await tiles.count()) === 17, `A: 17 tiles render for super_admin (got ${await tiles.count()})`)

  // Labels byte-verbatim (textContent keeps trailing spaces).
  for (const [key, expected] of Object.entries(SUPER_LABELS)) {
    const actual = await page
      .locator(`[data-testid="tile-label-${key}"]`)
      .evaluate((el) => el.textContent)
    check(actual === expected, `A: label "${expected}" verbatim (got "${actual}")`)
  }

  // Links: All cases → /cases/, else /cases/N.
  check(
    (await page.locator('[data-testid="tile-all"]').getAttribute('href')) === '/cases/',
    'A: All cases tile links to /cases/',
  )
  for (const id of [1, 2, 3, 6, 4, 7, 8, 11, 10, 15, 19, 12, 16, 9, 13, 14]) {
    check(
      (await page.locator(`[data-testid="tile-${id}"]`).getAttribute('href')) === `/cases/${id}`,
      `A: tile ${id} links to /cases/${id}`,
    )
  }

  // Share math + icon rule against the All cases total.
  const total = (await tileNumbers(page, 'all')).count
  for (const id of [1, 2, 3, 6, 4, 7, 8, 11, 10, 15, 19, 12, 16, 9, 13, 14]) {
    const t = await tileNumbers(page, String(id))
    const pct = total > 0 ? (t.count / total) * 100 : 0
    const expectedShare = pct.toFixed(2) + '%'
    const expectedIcon = pct >= 50 ? 'go' : 'Oo'
    check(t.share === expectedShare, `A: tile ${id} share ${t.share} = ${expectedShare}`)
    check(t.icon === expectedIcon, `A: tile ${id} icon ${t.icon} = ${expectedIcon}`)
  }
  check(
    total === 0 || (await tileNumbers(page, 'all')).icon === 'go',
    'A: All cases icon is go when share ≥ 50 (always 100% when total > 0)',
  )

  // Tile click navigates into the filtered case list (§6 screen, Placeholder now).
  await page.locator('[data-testid="tile-1"]').click()
  await page.waitForURL('**/cases/1', { timeout: 10000 })
  check(page.url().endsWith('/cases/1'), 'A: tile click → /cases/1')

  await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: `${ART}dashboard-super.png`, fullPage: true })
  await ctx.close()
}

// --- Scenario B: client ------------------------------------------------------
async function scenarioB(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await login(page, 'client@clearalignershub.test')

  // Visible = unguarded + client + post-group = 12 tiles.
  const expectedVisible = CLIENT_VISIBLE
  const tiles = page.locator('[data-testid^="tile-"]:not([data-testid^="tile-label"])')
  check(
    (await tiles.count()) === 12,
    `B: 12 tiles render for client (got ${await tiles.count()})`,
  )

  for (const key of expectedVisible) {
    check(
      (await page.locator(`[data-testid="tile-${key}"]`).count()) === 1,
      `B: tile ${key} visible for client`,
    )
    const expected = SUPER_LABELS[key]
    const actual = await page
      .locator(`[data-testid="tile-label-${key}"]`)
      .evaluate((el) => el.textContent)
    check(actual === expected, `B: label "${expected}" verbatim for client`)
  }

  // Role-filtered rows must not render at all.
  for (const key of CLIENT_HIDDEN) {
    check(
      (await page.locator(`[data-testid="tile-${key}"]`).count()) === 0,
      `B: tile ${key} hidden for client`,
    )
  }

  await page.screenshot({ path: `${ART}dashboard-client.png`, fullPage: true })
  await ctx.close()
}

// --- Scenarios C–G: remaining 5 roles (§5 role matrix) ------------------------
// Only visible/hidden set membership is asserted (counts come from seed and
// will drift; membership is the parity contract).
async function scenarioRoles(browser, email, expected) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  const tag = email.split('@')[0].replace('demo-', '')
  await login(page, email)

  for (const key of expected.visible) {
    check(
      (await page.locator(`[data-testid="tile-${key}"]`).count()) === 1,
      `${tag}: tile ${key} visible`,
    )
  }
  for (const key of expected.hidden) {
    check(
      (await page.locator(`[data-testid="tile-${key}"]`).count()) === 0,
      `${tag}: tile ${key} hidden`,
    )
  }

  await page.screenshot({ path: `${ART}dashboard-${tag}.png`, fullPage: true })
  await ctx.close()
}

// --- run ---------------------------------------------------------------------
const browser = await chromium.launch({ executablePath: EXE, headless: true })
try {
  await scenarioA(browser)
  await scenarioB(browser)
  for (const [email, expected] of Object.entries(ROLE_TILE_SETS)) {
    await scenarioRoles(browser, email, expected)
  }
} catch (err) {
  check(false, `unexpected error: ${err.message}`)
} finally {
  await browser.close()
}

console.log(`\n${failures.length === 0 ? 'ALL PASS' : `${failures.length} FAILURE(S)`}`)
if (failures.length) failures.forEach((f) => console.log(`  ✗ ${f}`))
process.exit(failures.length ? 1 : 0)
