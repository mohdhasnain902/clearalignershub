// Follow-up live checks: null location on /cases, table wrapper, narrow
// viewports (1024 / 768) overflow + Actions reachability on the 4 review pages.
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { chromium } = require('/home/arcore/.npm-global/lib/node_modules/omniroute/node_modules/playwright-core')

const BASE = 'http://localhost:5174'
const EXE = '/home/arcore/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome'
const PASS = 'E2eShellPass123!'

const browser = await chromium.launch({ executablePath: EXE, headless: true })
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
await page.locator('input.input').first().fill('super@clearalignershub.test')
await page.locator('input[type="password"]').fill(PASS)
await page.locator('button[type="submit"]').click()
await page.waitForURL('**/dashboard', { timeout: 15000 })

// --- 1. /cases: locate the 2 literal "null" text nodes ---
await page.goto(`${BASE}/cases`, { waitUntil: 'networkidle' })
await page.waitForTimeout(400)
const nullInfo = await page.evaluate(() => {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const out = []
  while (w.nextNode()) {
    const t = w.currentNode.nodeValue
    if (/\bnull\b/.test(t)) {
      const el = w.currentNode.parentElement
      out.push({
        text: t.trim().slice(0, 80),
        tag: el.tagName,
        testid: el.closest('[data-testid]')?.getAttribute('data-testid') || '',
        cls: (el.className || '').toString().slice(0, 60),
      })
    }
  }
  return out
})
console.log('NULL NODES on /cases:', JSON.stringify(nullInfo, null, 2))

// --- 2. /cases table wrapper structure ---
const wrap = await page.evaluate(() => {
  const table = document.querySelector('table[data-testid="cases-table"]')
  if (!table) return null
  const chain = []
  let n = table
  for (let i = 0; i < 4 && n; i++, n = n.parentElement) {
    const cs = getComputedStyle(n)
    chain.push({ cls: (n.className || '').toString().slice(0, 90), overflowX: cs.overflowX, scrollW: n.scrollWidth, clientW: n.clientWidth })
  }
  const ths = [...table.querySelectorAll('thead th')].map((t) => t.textContent.trim())
  return { chain, headers: ths }
})
console.log('CASES TABLE WRAP:', JSON.stringify(wrap, null, 2))

// --- 3. narrow viewports: /cases /permissions /completed-cases /history ---
for (const vw of [1024, 768]) {
  await page.setViewportSize({ width: vw, height: 800 })
  for (const path of ['/cases', '/permissions', '/completed-cases', '/history']) {
    await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(350)
    const r = await page.evaluate((pth) => {
      const doc = document.documentElement
      const out = {
        path: pth,
        docScroll: doc.scrollWidth,
        docClient: doc.clientWidth,
        overflow: doc.scrollWidth > doc.clientWidth + 1,
        nulls: (() => {
          const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
          let n = 0
          while (w.nextNode()) if (/\bnull\b/.test(w.currentNode.nodeValue)) n++
          return n
        })(),
      }
      const wrapEl = document.querySelector('.table-responsive')
      const table = document.querySelector('table')
      if (table) {
        const ths = [...table.querySelectorAll('thead th')]
        const act = ths.find((t) => t.textContent.trim() === 'Actions')
        if (act) {
          if (wrapEl && wrapEl.scrollWidth > wrapEl.clientWidth) wrapEl.scrollLeft = wrapEl.scrollWidth
          const rr = act.getBoundingClientRect()
          out.actions = { left: Math.round(rr.left), right: Math.round(rr.right), inView: rr.left >= 0 && rr.right <= window.innerWidth + 1 }
        } else out.actions = 'no Actions header'
      }
      const label = document.querySelector('label[for$="-per-page"]')
      if (label) out.rppH = Math.round(label.getBoundingClientRect().height)
      return out
    }, path)
    console.log(`VW ${vw} — ${JSON.stringify(r)}`)
  }
}
await browser.close()
