// ============================================================================
// E2E — role ↔ permission matrix (extension 2026-10-20, backend rolesExtrasRouter)
//
// Run:  node scripts/e2e-role-permissions.mjs  (needs backend :4000 + vite :5174)
// Artifacts: e2e-artifacts/role-permissions-*.png
//
// Contract verified:
//   - /update-role/:guid renders RolePermissionsPanel (guid fix — param name)
//   - catalog = GET /api/permissions?per_page=100 (paginated crud list —
//     there is NO /permissions/all route; discovered 2026-10-21)
//   - GET /api/roles/:id/permissions → attached set pre-checked
//   - Save disabled until selection differs from baseline (dirty tracking)
//   - Save → PUT /api/roles/:id/permissions {permission_ids} = FULL replace
//     (2 ids first, then Clear → [] clears server-side)
//   - Select all / Clear buttons toggle the visual set; Clear w/o save = no dirty
//   - reload → persisted; /role-detail/:guid renders (no spinner — guid fix)
//   - cleanup: DELETE the throwaway role via API (restores DB)
// ============================================================================
import { createRequire } from 'node:module'
import fs from 'node:fs'

const require = createRequire(import.meta.url)
const { chromium } = require('/home/arcore/.npm-global/lib/node_modules/omniroute/node_modules/playwright-core')

const BASE = 'http://localhost:5174'
const API = 'http://localhost:4000/api'
const EXE = '/home/arcore/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome'
const ART = new URL('../e2e-artifacts/', import.meta.url).pathname
fs.mkdirSync(ART, { recursive: true })

const PASS = 'E2eShellPass123!'
const failures = []
const check = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'} — ${msg}`)
  if (!cond) failures.push(msg)
}

/** Authenticated API call using the session token captured from localStorage. */
let TOKEN = ''
async function api(path, opts = {}) {
  const res = await fetch(`${API}${path}`, {
    method: opts.method || 'GET',
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  })
  const env = await res.json().catch(() => null)
  return { status: res.status, env }
}

async function login(page, identifier) {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
  await page.locator('input.input').first().fill(identifier)
  await page.locator('input[type="password"]').fill(PASS)
  await page.locator('button:has-text("SIGN IN")').click()
  await page.waitForURL('**/dashboard', { timeout: 15000 })
  await page.locator('aside').waitFor({ state: 'visible' })
  TOKEN = await page.evaluate(() => localStorage.getItem('token'))
}

const checkedCount = (page) => page.locator('input[type="checkbox"][data-testid^="role-perm-"]:checked').count()
const saveDisabled = (page) => page.locator('[data-testid="role-permissions-save"]').isDisabled()
const checkboxes = (page) => page.locator('input[type="checkbox"][data-testid^="role-perm-"]')

/** Two real permission ids picked by slug from the catalog. */
async function permIds(slugs) {
  const { status, env } = await api('/permissions?per_page=100&page=1')
  if (status !== 200) throw new Error(`permissions list → ${status}`)
  const rows = env?.data?.data
  if (!Array.isArray(rows)) throw new Error('permissions list: paginator data missing')
  const byName = new Map(rows.map((p) => [p.name, p.id]))
  for (const s of slugs) if (!byName.has(s)) throw new Error(`slug missing from catalog: ${s}`)
  return { ids: slugs.map((s) => byName.get(s)), total: rows.length }
}

async function scenario(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await login(page, 'super@clearalignershub.test')

  // --- throwaway role (created inside try so finally always cleans up) -----
  const roleName = `e2e-perm-matrix-${Date.now()}`
  let roleId = ''
  try {
    const created = await api('/roles/store', { method: 'POST', body: { name: roleName, guard_name: 'web' } })
    check(created.status === 200 || created.status === 201, `API: create throwaway role (${created.status})`)
    const role = created.env?.data
    roleId = role?.id ?? ''
    check(!!roleId, `role id = ${roleId}`)
    const attached0 = await api(`/roles/${roleId}/permissions`)
    check(attached0.status === 200 && attached0.env.data.length === 0, 'API: new role attaches 0 permissions')

    const { ids: [permA, permB], total } = await permIds(['roles-list', 'roles-detail'])
    check(total >= 80, `catalog total = ${total} (expect 80)`)
    // --- panel loads (also = guid-param fix check on /update-role/:guid) ----
    await page.goto(`${BASE}/update-role/${roleId}`, { waitUntil: 'networkidle' })
    await page.locator('[data-testid="role-permissions"]').waitFor({ timeout: 12000 })
    await page.locator('input[type="checkbox"][data-testid^="role-perm-"]').first().waitFor({ timeout: 12000 })
    const panelLoader = await page.locator('[data-testid="role-permissions"] .loader-parent').count()
    check(panelLoader === 0, 'panel: loaded (no spinner)')
    const cbTotal = await checkboxes(page).count()
    check(cbTotal === total, `panel: one checkbox per permission (${cbTotal}/${total})`)
    check((await checkedCount(page)) === 0, 'panel: fresh role starts with 0 checked')
    check(await saveDisabled(page), 'panel: Save disabled at baseline (not dirty)')
    await page.screenshot({ path: `${ART}role-permissions-loaded.png`, fullPage: true })

    // --- Select all / Clear are visual-only until Save ---------------------
    await page.locator('[data-testid="role-permissions-all"]').click()
    check((await checkedCount(page)) === total, `Select all checks every box (${await checkedCount(page)}/${total})`)
    await page.locator('[data-testid="role-permissions-none"]').click()
    check((await checkedCount(page)) === 0, 'Clear unchecks every box')
    check(await saveDisabled(page), 'Save still disabled after select-all + clear (net-zero = baseline)')

    // --- toggle 2 → Save → PUT carries the full id set ---------------------
    await page.locator(`[data-testid="role-perm-${permA}"]`).click()
    await page.locator(`[data-testid="role-perm-${permB}"]`).click()
    check((await checkedCount(page)) === 2, 'two boxes checked')
    check(!(await saveDisabled(page)), 'Save enabled once dirty')

    const putWait = page.waitForResponse(
      (r) => r.request().method() === 'PUT' && new URL(r.url()).pathname === `/api/roles/${roleId}/permissions`,
      { timeout: 12000 },
    )
    await page.locator('[data-testid="role-permissions-save"]').click()
    const putRes = await putWait
    const putJson = await putRes.json().catch(() => null)
    const sent = [...(putJson?.data ?? []).map((r) => r.id)].sort((a, b) => a - b)
    check(putRes.status() === 200, `PUT → ${putRes.status()}`)
    check(
      JSON.stringify(sent) === JSON.stringify([permA, permB].sort((a, b) => a - b)),
      `PUT response = exactly [${permA}, ${permB}] (got ${JSON.stringify(sent)})`,
    )
    await page.locator('[aria-live="polite"]', { hasText: 'Permissions updated' }).waitFor({ timeout: 6000 })
    check(true, 'success toast "Permissions updated"')
    check(await saveDisabled(page), 'Save disabled again after save (baseline reset)')
    await page.screenshot({ path: `${ART}role-permissions-saved-2.png`, fullPage: true })

    // --- server truth + persistence across reload --------------------------
    const after1 = await api(`/roles/${roleId}/permissions`)
    const ids1 = after1.env.data.map((r) => r.id).sort((a, b) => a - b)
    check(
      JSON.stringify(ids1) === JSON.stringify([permA, permB].sort((a, b) => a - b)),
      `API: attached set = [${permA}, ${permB}] (got ${JSON.stringify(ids1)})`,
    )
    await page.reload({ waitUntil: 'networkidle' })
    await page.locator('input[type="checkbox"][data-testid^="role-perm-"]').first().waitFor({ timeout: 12000 })
    check((await checkedCount(page)) === 2, 'reload: 2 boxes still checked (persisted)')

    // --- Clear + Save = empty array clears ---------------------------------
    await page.locator('[data-testid="role-permissions-none"]').click()
    check(!(await saveDisabled(page)), 'Clear after save = dirty')
    await page.locator('[data-testid="role-permissions-save"]').click()
    await page.locator('[aria-live="polite"]', { hasText: 'Permissions updated' }).waitFor({ timeout: 6000 })
    const after2 = await api(`/roles/${roleId}/permissions`)
    check(after2.env.data.length === 0, `API: empty replace cleared (got ${after2.env.data.length})`)
    await page.reload({ waitUntil: 'networkidle' })
    await page.locator('input[type="checkbox"][data-testid^="role-perm-"]').first().waitFor({ timeout: 12000 })
    check((await checkedCount(page)) === 0, 'reload: 0 checked after clear')

    // --- detail route renders (guid fix, from the regression doc) ----------
    await page.goto(`${BASE}/role-detail/${roleId}`, { waitUntil: 'networkidle' })
    await page.locator('.main-title').first().waitFor({ timeout: 8000 })
    const detailLoader = await page.locator('.loader-parent').count()
    check(detailLoader === 0, '/role-detail/:guid renders with no spinner')
    await page.screenshot({ path: `${ART}role-detail-render.png`, fullPage: true })
  } finally {
    // --- cleanup: remove throwaway role (restores DB) ----------------------
    if (roleId) {
      const del = await api(`/roles/${roleId}`, { method: 'DELETE' })
      console.log(`cleanup: DELETE role ${roleId} → ${del.status}`)
    }
    await ctx.close()
  }
}

// --- Main -------------------------------------------------------------------
const browser = await chromium.launch({ executablePath: EXE, headless: true })
try {
  await scenario(browser)
} finally {
  await browser.close()
}

if (failures.length) {
  console.error(`\n${failures.length} FAILURE(S)`)
  process.exit(1)
}
console.log('\nALL CHECKS PASSED')
