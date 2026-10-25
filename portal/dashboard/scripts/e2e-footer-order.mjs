// ============================================================================
// E2E verification: the pagination footer renders BELOW the data table on every
// list page (user decision 2026-10-18 — replaced the earlier "footer above the
// table" arrangement).
//
// Run:  node scripts/e2e-footer-order.mjs   (needs backend :4000 + vite :5174)
// Uses playwright-core from the global omniroute install (no dashboard deps).
//
// Why this exists: the other e2e suites locate footer/table only by data-testid
// and never assert their ORDER, so an above-table regression would still pass
// them. This script closes that gap: for each of the 10 list pages it asserts
//   (1) footer marker + table marker both render, and
//   (2) the footer node FOLLOWS the table node in document order
//       (compareDocumentPosition & DOCUMENT_POSITION_FOLLOWING).
//
// Login: super@clearalignershub.test — super_admin holds every *-list permission
// (users/roles/permissions/teams/sub-client/patient-cases/pending-approvals) plus
// the ungated history/completed/notifications routes.
// ============================================================================
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { chromium } = require('/home/arcore/.npm-global/lib/node_modules/omniroute/node_modules/playwright-core')

const BASE = 'http://localhost:5174'
const EXE = '/home/arcore/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome'
const PASS = 'E2eShellPass123!'
const failures = []
const check = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'} — ${msg}`)
  if (!cond) failures.push(msg)
}

// footer marker: dedicated footer testid (cases) or the paginator page-info span
// (everything else); table marker: `${x}-table`. basePath values verified in
// src/pages (*ListPage.tsx → CrudListPage basePath="user|role|permission|team|
// sub-client") and the five hand-rolled list pages.
const PAGES = [
  { path: '/cases', footer: 'cases-footer', table: 'cases-table', label: 'AllCasesPage' },
  { path: '/completed-cases', footer: 'cc-page-info', table: 'cc-table', label: 'CompletedCasesPage' },
  { path: '/history', footer: 'hist-page-info', table: 'hist-table', label: 'HistoryListPage' },
  { path: '/notifications', footer: 'notif-page-info', table: 'notif-table', label: 'NotificationsPage' },
  { path: '/approvals', footer: 'apr-page-info', table: 'apr-table', label: 'ApprovalsListPage' },
  { path: '/users', footer: 'user-page-info', table: 'user-table', label: 'CrudListPage /users' },
  { path: '/roles', footer: 'role-page-info', table: 'role-table', label: 'CrudListPage /roles' },
  { path: '/permissions', footer: 'permission-page-info', table: 'permission-table', label: 'CrudListPage /permissions' },
  { path: '/teams', footer: 'team-page-info', table: 'team-table', label: 'CrudListPage /teams' },
  { path: '/sub-clients', footer: 'sub-client-page-info', table: 'sub-client-table', label: 'CrudListPage /sub-clients' },
]

async function login(page) {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
  await page.locator('input.input').first().fill('super@clearalignershub.test')
  await page.locator('input[type="password"]').fill(PASS)
  await page.locator('button:has-text("SIGN IN")').click()
  await page.waitForURL('**/dashboard', { timeout: 15000 })
  await page.locator('aside').waitFor({ state: 'visible' })
}

const run = async () => {
  const browser = await chromium.launch({ executablePath: EXE, headless: true })
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await login(page)

  for (const p of PAGES) {
    await page.goto(`${BASE}${p.path}`, { waitUntil: 'domcontentloaded' })
    try {
      await page.waitForSelector(`[data-testid="${p.footer}"]`, { state: 'visible', timeout: 15000 })
      await page.waitForSelector(`[data-testid="${p.table}"]`, { state: 'visible', timeout: 15000 })
    } catch (e) {
      check(false, `${p.label} (${p.path}): markers rendered [${p.footer}] + [${p.table}] (${e.message.split('\n')[0]})`)
      continue
    }

    // Document-order assertion: footer must FOLLOW the table (table above).
    const res = await page.evaluate(
      ([f, t]) => {
        const fe = document.querySelector(`[data-testid="${f}"]`)
        const te = document.querySelector(`[data-testid="${t}"]`)
        if (!fe || !te) return { ok: false, why: `queried again: footer=${!!fe} table=${!!te}` }
        const footerAfter = (te.compareDocumentPosition(fe) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
        return { ok: footerAfter, why: footerAfter ? '' : 'footer node appears BEFORE table node in document order' }
      },
      [p.footer, p.table],
    )
    check(res.ok, `${p.label} (${p.path}): footer "${p.footer}" below table "${p.table}"${res.why ? ` — ${res.why}` : ''}`)
  }

  await browser.close()
  console.log(failures.length ? `\n${failures.length} FAILURE(S)` : '\nALL CHECKS PASSED')
  process.exit(failures.length ? 1 : 0)
}

run().catch((e) => {
  console.error('SCRIPT ERROR:', e)
  process.exit(2)
})
