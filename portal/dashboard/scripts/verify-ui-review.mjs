// ============================================================================
// Live verification of the external UI-review claims (2026-10-19).
// Needs backend :4000 + vite :5174. Uses global omniroute playwright-core.
//
// Claims tested per list page:
//   1. Page-level horizontal overflow (document scrollWidth > clientWidth)
//   2. Literal "null" text rendered anywhere in body
//   3. Actions column: reachable inside .table-responsive (scroll to end,
//      cell right edge inside viewport — not clipped by shell/viewport)
//   4. "Rows per page" label wrap (clientHeight > one line ≈ 22px)
//   5. Tailwind sanity: .flex computes to display:flex (utilities active)
//   6. .table-responsive inner scroll (table wider than card = SIC-intended)
//
// Run: node scripts/verify-ui-review.mjs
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

const PAGES = [
  { path: '/cases', table: 'cases-table' },
  { path: '/permissions', table: 'permission-table' },
  { path: '/roles', table: 'role-table' },
  { path: '/users', table: 'user-table' },
  { path: '/teams', table: 'team-table' },
  { path: '/sub-clients', table: 'sub-client-table' },
]

const browser = await chromium.launch({ executablePath: EXE, headless: true })
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })

// login
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
await page.locator('input.input').first().fill('super@clearalignershub.test')
await page.locator('input[type="password"]').fill(PASS)
await page.locator('button[type="submit"]').click()
await page.waitForURL('**/dashboard', { timeout: 15000 })

for (const p of PAGES) {
  await page.goto(`${BASE}${p.path}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)

  // 1. page-level overflow
  const ov = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    win: document.documentElement.clientWidth,
    body: document.body.scrollWidth,
  }))
  check(ov.doc <= ov.win + 1, `${p.path}: no page-level h-overflow (scrollWidth ${ov.doc} <= clientWidth ${ov.win})`)

  // 2. literal "null" text (direct text nodes only, whole body)
  const nulls = await page.evaluate(() => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    let n = 0
    while (w.nextNode()) if (/\bnull\b/.test(w.currentNode.nodeValue)) n++
    return n
  })
  check(nulls === 0, `${p.path}: no literal "null" text (found ${nulls})`)

  // 5. tailwind sanity (.flex displays flex)
  const flexOk = await page.evaluate(() => {
    const el = document.querySelector('.flex')
    return !!el && getComputedStyle(el).display === 'flex'
  })
  check(flexOk, `${p.path}: tailwind .flex utility active`)

  // 6. table-responsive inner overflow + Actions reachability
  const hasTable = await page.locator(`table[data-testid="${p.table}"]`).count()
  check(hasTable > 0, `${p.path}: table renders`)
  const inner = await page.evaluate((tid) => {
    const wrap = document.querySelector('.table-responsive')
    if (!wrap) return { present: false }
    return { present: true, scroll: wrap.scrollWidth, client: wrap.clientWidth, canScroll: wrap.scrollWidth > wrap.clientWidth }
  }, p.table)
  check(inner.present, `${p.path}: .table-responsive wrapper present`)

  // 3. Actions header cell — scroll wrapper fully right, then measure
  const actions = await page.evaluate((tid) => {
    const wrap = document.querySelector('.table-responsive')
    const table = document.querySelector(`table[data-testid="${tid}"]`)
    if (!wrap || !table) return null
    if (wrap.scrollWidth > wrap.clientWidth) wrap.scrollLeft = wrap.scrollWidth
    const ths = [...table.querySelectorAll('thead th')]
    const act = ths.find((t) => t.textContent.trim() === 'Actions') || ths[ths.length - 1]
    const r = act.getBoundingClientRect()
    return { right: r.right, left: r.left, vw: window.innerWidth, text: act.textContent.trim() }
  }, p.table)
  if (actions) {
    check(actions.left >= 0 && actions.right <= actions.vw + 1,
      `${p.path}: Actions column fully in viewport after scroll (left ${Math.round(actions.left)}, right ${Math.round(actions.right)}, vw ${actions.vw})`)
  } else {
    check(false, `${p.path}: Actions column locatable`)
  }

  // 4. rows-per-page label wrap (one line ≈ 22px at 14px font)
  const rpp = await page.evaluate((basePath) => {
    const label = document.querySelector(`label[for="${basePath}-per-page"]`)
    if (!label) return null
    const cs = getComputedStyle(label)
    return { h: label.getBoundingClientRect().height, lh: parseFloat(cs.lineHeight) || 20 }
  }, p.table.replace('-table', ''))
  if (rpp) check(rpp.h <= rpp.lh + 4, `${p.path}: "Rows per page" single line (h=${rpp.h}px, lh=${rpp.lh}px)`)
  else check(false, `${p.path}: rows-per-page label present`)
}

await browser.close()
console.log(failures.length ? `\n${failures.length} FAILURES:\n- ${failures.join('\n- ')}` : '\nALL CHECKS PASSED')
process.exit(failures.length ? 1 : 0)
