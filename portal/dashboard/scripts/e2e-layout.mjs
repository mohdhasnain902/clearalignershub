// ============================================================================
// E2E layout guard: document-overflow + Tailwind-active + Actions-in-view +
// rows-per-page-label single-line, across 11 routes × 3 widths
// (1280 / 1024 / 768). Born from the 2026-10-19 external UI-review triage:
// 6 FALSE claims (page overflow, clipped Actions, TW4 @theme, no shared
// primitives, per-row intervals, server delete) were disproven manually — this
// script keeps them disproven.
//
// Run:  node scripts/e2e-layout.mjs   (needs backend :4000 + vite :5174)
// Uses playwright-core from the global omniroute install (no dashboard deps).
//
// Deliberately does NOT assert cell content (no anti-"null" check): the
// literal "null" cells are SIC-pinned (FRONTEND-PROMPT.md §6 / e2e-cases.mjs).
//
// Checks per (width, route):
//   (1) no document-level horizontal overflow (scrollWidth <= clientWidth)
//   (2) when a table has an "Actions" header, its rect stays inside the viewport
//   (3) rows-per-page label renders single-line:
//         bootstrap pages (label[for$="-per-page"])  height <= 24px (line-height)
//         /cases ([data-testid=cases-footer] label, select nested) height <= 38px
//       — guard for the 2026-10-19 nowrap+wrap fix (UI-review finding #12)
//   (4) Tailwind actually generates CSS (once/width on /cases: .text-xs
//       computed 12px + label white-space: nowrap in effect)
//
// Login: super@clearalignershub.test (super_admin holds every *-list perm).
// ============================================================================
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { chromium } = require('/home/arcore/.npm-global/lib/node_modules/omniroute/node_modules/playwright-core')

const BASE = 'http://localhost:5174'
const EXE = '/home/arcore/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome'
const PASS = 'E2eShellPass123!'
const WIDTHS = [1280, 1024, 768]

// 10 footer-order routes + /dashboard (tiles page — table/rpp checks skip there).
const ROUTES = [
  { path: '/dashboard', label: 'Dashboard' },
  { path: '/cases', label: 'AllCasesPage', casesFooter: true },
  { path: '/completed-cases', label: 'CompletedCasesPage' },
  { path: '/history', label: 'HistoryListPage' },
  { path: '/notifications', label: 'NotificationsPage' },
  { path: '/approvals', label: 'ApprovalsListPage' },
  { path: '/users', label: 'CrudListPage /users' },
  { path: '/roles', label: 'CrudListPage /roles' },
  { path: '/permissions', label: 'CrudListPage /permissions' },
  { path: '/teams', label: 'CrudListPage /teams' },
  { path: '/sub-clients', label: 'CrudListPage /sub-clients' },
]

const failures = []
const check = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'} — ${msg}`)
  if (!cond) failures.push(msg)
}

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
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await login(page)

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 })

    // (4) Tailwind-active — once per width, /cases has .text-xs spans + nowrap label.
    await page.goto(`${BASE}/cases`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(300)
    const tw = await page.evaluate(() => {
      const probe = document.querySelector('.text-xs')
      const rpp = document.querySelector('[data-testid="cases-footer"] label')
      return {
        textXs: probe ? getComputedStyle(probe).fontSize : null,
        rppSpace: rpp ? getComputedStyle(rpp).whiteSpace : null,
      }
    })
    check(tw.textXs === '12px', `[${width}] Tailwind active (.text-xs computed 12px — got ${tw.textXs})`)
    check(tw.rppSpace === 'nowrap', `[${width}] cases rpp label white-space nowrap in effect (got ${tw.rppSpace})`)

    for (const r of ROUTES) {
      await page.goto(`${BASE}${r.path}`, { waitUntil: 'networkidle' })
      await page.waitForTimeout(300)

      // (1) document-level horizontal overflow — the page as a whole must fit.
      const ov = await page.evaluate(() => ({
        sw: document.documentElement.scrollWidth,
        cw: document.documentElement.clientWidth,
      }))
      check(ov.sw <= ov.cw, `[${width}] ${r.label} (${r.path}): no doc overflow (scrollW ${ov.sw} <= clientW ${ov.cw})`)

      // (2) Actions column header fully inside the viewport (when present).
      const act = await page.evaluate(() => {
        const ths = [...document.querySelectorAll('thead th')]
        const th = ths.find((t) => t.textContent.trim() === 'Actions')
        if (!th) return null
        const b = th.getBoundingClientRect()
        return { left: Math.round(b.left), right: Math.round(b.right), vw: window.innerWidth }
      })
      if (act) {
        check(
          act.left >= 0 && act.right <= act.vw,
          `[${width}] ${r.label} (${r.path}): Actions header in-view (${act.left}..${act.right} of ${act.vw})`,
        )
      }

      // (3) rows-per-page label single-line (guard for the nowrap+wrap fix).
      const rpp = await page.evaluate((isCases) => {
        const el = isCases
          ? document.querySelector('[data-testid="cases-footer"] label')
          : document.querySelector('label[for$="-per-page"]')
        if (!el) return null
        return { h: Math.round(el.getBoundingClientRect().height) }
      }, !!r.casesFooter)
      if (rpp) {
        // Empirical: bootstrap label line-height = 24px (1 line = 24, the old
        // squeeze bug rendered 72 = 3 lines); cases nests the <select> (h≈34).
        const limit = r.casesFooter ? 38 : 24
        check(
          rpp.h <= limit,
          `[${width}] ${r.label} (${r.path}): rpp label single-line (h ${rpp.h} <= ${limit})`,
        )
      }
    }
  }

  await browser.close()
  console.log(failures.length ? `\n${failures.length} FAILURE(S)` : '\nALL CHECKS PASSED')
  process.exit(failures.length ? 1 : 0)
}

run().catch((e) => {
  console.error('SCRIPT ERROR:', e)
  process.exit(2)
})
