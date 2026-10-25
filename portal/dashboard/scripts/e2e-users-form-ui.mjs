// E2E — UsersFormPage UI (roles single-select dropdown, permissions grid) + dashboard cards.
//
// Fixes verified (2026-10-21/22):
//   1. Roles = SelectDropdown SINGLE-select (names, no checkboxes — dropdowns
//      are single-selection; 0/15 users have >1 role). Was <select multiple>
//      with "id: name" options, then a checkbox multi-select (wrong UX).
//   2. NO Teams field on the user form (original portal has none; teams are
//      assigned via the teams screens). `teams` key omitted from payload.
//   3. Permissions = full-width .perm-grid, NO inner scroller (page scrolls).
//   4. Dashboard tiles (UserDashboard = routed /dashboard) enlarged: 4-col
//      xl grid, p-6 / text-4xl, min-h 152px — board covers the full page.
//   5. Panel opaque via --bg-tertiary token (now DEFINED in design-tokens.css).
//
// Contract probe: form is submitted with the network request ABORTED
// (route.abort) so the DB stays untouched, while the captured request body is
// asserted (roles: number[1], permissions: slug[], NO teams key).
//
// Run:  node scripts/e2e-users-form-ui.mjs   (needs backend :4000 + vite :5174)
// Artifacts: e2e-artifacts/users-form-*.png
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

const run = async () => {
  const browser = await chromium.launch({ executablePath: EXE, headless: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await login(page, 'super@clearalignershub.test')

  // ── 1. Create-user form: dropdowns + permissions grid ─────────────────────
  await page.goto(`${BASE}/create-user`, { waitUntil: 'networkidle' })
  await page.locator('[data-testid="user-form"]').waitFor({ state: 'visible' })

  // Old copy must be gone; new labels present; NO Teams field at all.
  const body = await page.locator('body').innerText()
  check(!body.includes('comma-separated'), 'no "(comma-separated ids)" label text')
  check(
    (await page.locator('label[for="user-role_ids"]').innerText()).trim() === 'Roles',
    'Roles label is plain "Roles"',
  )
  check(
    (await page.locator('label[for="user-team_ids"]').count()) === 0,
    'no Teams field on the user form',
  )

  // Roles dropdown: SINGLE-select — open panel, assert NO checkboxes,
  // click the FIRST option row → trigger shows its NAME and panel closes.
  const rolesTrigger = page.locator('[data-testid="user-role_ids"]')
  check(await rolesTrigger.isVisible(), 'roles dropdown trigger visible')
  check(
    await rolesTrigger.evaluate((el) => el.tagName) === 'BUTTON',
    'roles trigger is a BUTTON (not <select multiple>)',
  )
  await rolesTrigger.click()
  const panel = page.locator('.multi-select-panel')
  await panel.waitFor({ state: 'visible', timeout: 5000 })
  const optCount = await panel.locator('.multi-select-item').count()
  check(optCount > 0, `roles panel lists options (${optCount})`)
  // Single-select: the panel must contain NO checkbox inputs.
  check(
    (await panel.locator('input[type="checkbox"]').count()) === 0,
    'roles panel has no checkboxes (single-select)',
  )
  // Panel must be OPAQUE (regression 2026-10-21: --bg-tertiary was undefined
  // everywhere → background resolved to none → see-through panel).
  const panelFill = await panel.evaluate((el) => getComputedStyle(el).backgroundColor)
  const alpha = (() => {
    const m = panelFill.match(/rgba?\([^)]*\)/)
    if (!m) return -1
    const parts = m[0].replace(/rgba?\(|\)/g, '').split(',').map((v) => parseFloat(v))
    return parts.length === 4 ? parts[3] : 1
  })()
  check(
    alpha === 1 && !/^rgba\(0, 0, 0, 0\)$/.test(panelFill),
    `panel fill is opaque (computed ${panelFill})`,
  )
  const firstName = (await panel.locator('.multi-select-item span').first().innerText()).trim()
  await panel.locator('.multi-select-item').first().click()
  const triggerText = (await rolesTrigger.innerText()).trim()
  check(triggerText.includes(firstName), `trigger shows role NAME "${firstName}" (got "${triggerText}")`)
  check(!/^\d+:/.test(triggerText), 'trigger does not show "id: name" form')
  check(!(await panel.isVisible()), 'selecting an option closes the panel (single-select)')
  await page.screenshot({ path: `${ART}users-form-roles-open.png` })

  // Re-open + Escape still closes.
  await rolesTrigger.click()
  await panel.waitFor({ state: 'visible', timeout: 5000 })
  await page.keyboard.press('Escape')
  check(!(await panel.isVisible()), 'Escape closes the panel')

  // Permissions grid: full width, NO inner scroller (page scrolls instead).
  const grid = page.locator('[data-testid="user-permissions"]')
  await grid.scrollIntoViewIfNeeded()
  check(await grid.evaluate((el) => el.classList.contains('perm-grid')), 'permissions use .perm-grid')
  const gridMetrics = await grid.evaluate((el) => ({
    scrollH: el.scrollHeight,
    clientH: el.clientHeight,
    overflowY: getComputedStyle(el).overflowY,
    w: el.getBoundingClientRect().width,
    items: el.querySelectorAll('.perm-item').length,
  }))
  check(
    gridMetrics.overflowY !== 'auto' && gridMetrics.overflowY !== 'scroll',
    `permissions grid has no inner scroll (overflow-y: ${gridMetrics.overflowY})`,
  )
  check(
    gridMetrics.scrollH <= gridMetrics.clientH + 2,
    `grid content fits its box (scroll ${gridMetrics.scrollH} <= client ${gridMetrics.clientH})`,
  )
  check(gridMetrics.items > 0, `permission checkboxes rendered (${gridMetrics.items})`)
  const formW = await page.locator('[data-testid="user-form"]').evaluate((el) => el.getBoundingClientRect().width)
  check(
    gridMetrics.w >= formW - 4,
    `grid spans form width (${Math.round(gridMetrics.w)} vs ${Math.round(formW)})`,
  )
  // Page-level scrolling can reach the last permission item.
  const lastVisible = await page
    .locator('[data-testid="user-permissions"] .perm-item')
    .last()
    .evaluate((el) => {
      el.scrollIntoView({ block: 'center' })
      const r = el.getBoundingClientRect()
      return r.top >= 0 && r.bottom <= window.innerHeight
    })
  check(lastVisible, 'last permission reachable via PAGE scroll')
  await page.screenshot({ path: `${ART}users-form-permissions.png`, fullPage: true })

  // ── 2. Contract probe: submit ABORTED at the network layer, body asserted ──
  let storeBody = null
  let storePath = null
  await page.route('**/api/users/store', async (route) => {
    storeBody = route.request().postDataJSON()
    storePath = new URL(route.request().url()).pathname
    await route.abort('failed') // DB untouched
  })
  await page.locator('[data-testid="user-username"]').fill('e2e-form-ui-probe')
  await page.locator('[data-testid="user-email"]').fill('e2e-form-ui-probe@clearalignershub.test')
  await page.locator('[data-testid="user-first_name"]').fill('E2E')
  await page.locator('[data-testid="user-last_name"]').fill('Probe')
  await page.locator('[data-testid="user-password"]').fill('ProbePass123!')
  await page.locator('[data-testid="user-permissions"] .perm-item input').first().check()
  const submitPromise = page.waitForRequest((r) => r.url().includes('/api/users/store'), {
    timeout: 8000,
  })
  await page.locator('[data-testid="user-submit"]').click()
  await submitPromise.catch(() => {})
  await page.waitForTimeout(500) // let the aborted fetch settle / toast appear

  check(storeBody !== null, `POST body captured at ${storePath}`)
  if (storeBody) {
    check(
      Array.isArray(storeBody.roles) && storeBody.roles.every((n) => Number.isInteger(n)),
      `payload roles is number[] (got ${JSON.stringify(storeBody.roles)})`,
    )
    check(
      storeBody.roles.length === 1,
      `roles carries exactly ONE id from the single-select (${JSON.stringify(storeBody.roles)})`,
    )
    check(
      !('teams' in storeBody),
      'no teams key in payload (form has no Teams field)',
    )
    check(
      Array.isArray(storeBody.permissions) && storeBody.permissions.length >= 1,
      `payload permissions is slug[] with ≥1 (got ${JSON.stringify(storeBody.permissions)})`,
    )
    check(
      storeBody.roles.every((n) => !String(n).includes(':')),
      'no "id: name" strings leak into roles payload',
    )
  }
  await page.unroute('**/api/users/store')

  // ── 3. Dashboard tiles (UserDashboard): big, cover full content width ─────
  // The ROUTED /dashboard renders UserDashboard (tile board). AdminDashboard
  // is unrouted dead code — .stats-grid/.stat-card do not exist here.
  await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' })
  await page.locator('main a[data-testid^="tile-"]').first().waitFor({ state: 'visible', timeout: 8000 })
  const dash = await page.evaluate(() => {
    const main = document.querySelector('main')
    const grid = document.querySelector('main .grid')
    const tiles = [...document.querySelectorAll('main a[data-testid^="tile-"]')]
    const mainR = main ? main.getBoundingClientRect() : null
    const gridR = grid ? grid.getBoundingClientRect() : null
    const countEl = tiles[0] ? tiles[0].querySelector('[class*="text-4xl"]') : null
    return {
      hasStatsGrid: !!document.querySelector('.stats-grid'),
      mainW: mainR ? Math.round(mainR.width) : 0,
      mainPad: mainR ? Math.round(parseFloat(getComputedStyle(main).paddingLeft)) * 2 : 0,
      gridW: gridR ? Math.round(gridR.width) : 0,
      widths: tiles.map((t) => Math.round(t.getBoundingClientRect().width)),
      heights: tiles.map((t) => Math.round(t.getBoundingClientRect().height)),
      countFont: countEl ? parseFloat(getComputedStyle(countEl).fontSize) : 0,
      missingCta: tiles.filter((t) => !t.getAttribute('href')).length,
      missingId: tiles.filter((t) => !t.getAttribute('data-testid')).length,
    }
  })
  check(!dash.hasStatsGrid, 'routed dashboard is UserDashboard (no .stats-grid)')
  check(dash.widths.length > 0, `tile board rendered (${dash.widths.length} tiles)`)
  check(
    dash.widths.every((w) => w >= 240),
    `tiles are big (widths min ${Math.min(...dash.widths)}px, all >= 240)`,
  )
  check(
    dash.heights.every((h) => h >= 140),
    `tiles are tall (heights min ${Math.min(...dash.heights)}px, all >= 140)`,
  )
  check(
    dash.gridW > 0 && dash.gridW >= dash.mainW - dash.mainPad - 4,
    `tile grid covers full content width (${dash.gridW} of ${dash.mainW} - pad ${dash.mainPad})`,
  )
  check(dash.countFont >= 36, `tile count font enlarged (${dash.countFont}px)`)
  check(dash.missingCta === 0, 'every tile links to its cases route')
  check(dash.missingId === 0, 'every tile keeps its data-testid')
  await page.screenshot({ path: `${ART}dashboard-cards.png`, fullPage: true })

  await browser.close()

  console.log('\n' + (failures.length === 0 ? 'ALL CHECKS PASSED' : `${failures.length} FAILURES`))
  process.exit(failures.length === 0 ? 0 : 1)
}

run().catch((e) => {
  console.error('FATAL', e)
  process.exit(1)
})
