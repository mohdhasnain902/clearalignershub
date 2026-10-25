// ============================================================================
// STL fixture E2E — real OnyxCeph3 exports from docs/ verified END-TO-END
// against the 12-case DEMO matrix (user decision 2026-10-22: "keep the stl
// files in the 12 demo cases, not the test ones" / "remove it from the test
// suite" = the suite no longer OWNS any fixture case — it creates nothing).
//
// Run:  node scripts/e2e-stl-files.mjs   (needs backend :4000 + vite :5174 up)
//       cases must be seeded first:  npx tsx prisma/seed-cases-s5.ts
// Artifacts: e2e-artifacts/stl-*.png
//
// Target cases (seeded by seed-cases-s5.ts, kept permanently for manual checks):
//   S5-001  update-with-files path : Upper + Lower          (2 tiles)
//   S5-002  update-with-files path : Upper + Lower + Bite1 + Bite2 (4 tiles)
// Re-upload is idempotent: same source bytes, fresh uuid.stl stored name.
//
// Phase A (API): login → find seeded cases (no create!) → multipart upload →
//   asserts
//   1. envelope 200 + detail JSON field carries stored <uuid>.stl name (show)
//   2. storage/<guid>/<uuid>.stl byte-identical to source (sha256 + size)
//   3. GET /api/files/:guid?field=… byte-identical download (Bearer)
//   negatives: no-token 401, non-whitelisted field 404, .exe upload 422
// Phase B (UI): playwright — login, open /case-detail/:guid for both cases,
//   STL tiles render stored filenames, every download button fires a real
//   download whose bytes hash-match the source, screenshot each page.
// ============================================================================
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const require = createRequire(import.meta.url)
const { chromium } = require('/home/arcore/.npm-global/lib/node_modules/omniroute/node_modules/playwright-core')

const API = 'http://localhost:4000/api'
const BASE = 'http://localhost:5174'
const EXE = '/home/arcore/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome'
const ART = new URL('../e2e-artifacts/', import.meta.url).pathname
const DOCS = new URL('../../../docs/', import.meta.url).pathname
const STORAGE = new URL('../../backend/storage/', import.meta.url).pathname
const PASS = 'E2eShellPass123!'
const SUPER = 'super@clearalignershub.test'
fs.mkdirSync(ART, { recursive: true })

const failures = []
const check = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'} — ${msg}`)
  if (!cond) failures.push(msg)
}
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex')
const srcSha = (f) => sha(fs.readFileSync(path.join(DOCS, f)))

// ── fixture matrix: field → source file (per case) ─────────────────────────
// field = upload form fieldname + download whitelist; detailKey = detail-JSON
// key. They differ for the bite tiles — documented wire quirk cases.ts:440
// ("API key = byte, column = Bite"): detail exposes stl_byte_scan_file(2),
// upload/download accept stl_bite_scan_file(2). (sic, recon parity.)
const FIELDS = [
  { field: 'stl_upper_file', detailKey: 'stl_upper_file', tile: 'Stl Upper File' },
  { field: 'stl_lower_file', detailKey: 'stl_lower_file', tile: 'Stl Lower File' },
  { field: 'stl_bite_scan_file', detailKey: 'stl_byte_scan_file', tile: 'Stl BIte Scan File' },
  { field: 'stl_bite_scan_file2', detailKey: 'stl_byte_scan_file2', tile: 'Stl BIte Scan File 2' },
]
// Seed-owned targets — the suite MUST NOT create cases (12-row pin in
// e2e-cases.mjs). Files are re-uploaded via the update path to keep
// multipart-upload coverage; patient name/scalars are never sent (empty
// text-fields object → scalarsToPrisma 'update' = don't touch).
const TGT_A = {
  caseId: 'S5-001', // seeded 2-tile case
  files: [
    ['stl_upper_file', '0006-AG_OnyxCeph3_Export Step 1 of 25 Upper.stl'],
    ['stl_lower_file', '0006-AG_OnyxCeph3_Export Step 1 of 25 Lower.stl'],
  ],
}
const TGT_B = {
  caseId: 'S5-002', // seeded 4-tile case
  files: [
    ['stl_upper_file', '0007-JC_OnyxCeph3_Export Step 1 of 25 Upper Step 1 of 5 Upper.stl'],
    ['stl_lower_file', '0007-JC_OnyxCeph3_Export Step 1 of 5 Lower.stl'],
    ['stl_bite_scan_file', '0007-JC_OnyxCeph3_Export Step 1 of 25 Upper Step 1 of 5 Lower.stl'],
    ['stl_bite_scan_file2', '0007-JC_OnyxCeph3_Export Step 1 of 5 Upper.stl'],
  ],
}

// ── helpers ────────────────────────────────────────────────────────────────
async function login(identifier) {
  const r = await fetch(`${API}/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: identifier, password: PASS }),
  })
  const b = await r.json()
  if (r.status !== 200 || !b.data?.token) throw new Error(`login failed: ${JSON.stringify(b)}`)
  return b.data.token
}

async function jget(pathName, token) {
  const r = await fetch(`${API}${pathName}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  })
  return { status: r.status, body: await r.json() }
}

/** multipart POST (files + text fields) → { status, body } */
async function postForm(pathName, token, fields, files) {
  const fd = new FormData()
  for (const [k, v] of Object.entries(fields)) fd.set(k, v)
  for (const [field, fname] of files) {
    const buf = fs.readFileSync(path.join(DOCS, fname))
    fd.set(field, new Blob([buf], { type: 'application/octet-stream' }), fname)
  }
  const r = await fetch(`${API}${pathName}`, {
    method: 'POST',
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: fd,
  })
  return { status: r.status, body: await r.json() }
}

/** GET /patient_cases?search=<caseId> → exact-match row (guid) or null */
async function findCase(token, caseId) {
  const { body } = await jget(`/patient_cases?search=${encodeURIComponent(caseId)}&per_page=20`, token)
  const rows = body.data?.data ?? body.data ?? []
  return rows.find((r) => r.case_id === caseId) ?? null
}

/** download via /files/:guid?field=… → { status, sha } */
async function download(token, guid, field) {
  const r = await fetch(`${API}/files/${guid}?field=${encodeURIComponent(field)}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  })
  const buf = Buffer.from(await r.arrayBuffer())
  return { status: r.status, sha: sha(buf), size: buf.length }
}

// ── Phase A: API upload → detail → disk → download byte-verification ──────
async function phaseA() {
  console.log('== Phase A (API): find seeded cases → upload → detail → disk → download ==')
  const token = await login(SUPER)

  // Both targets come from the seed — never created here (12-row pin).
  const a0 = await findCase(token, TGT_A.caseId)
  check(!!a0, `seeded ${TGT_A.caseId} present (run seed-cases-s5 if missing)`)
  const b = await findCase(token, TGT_B.caseId)
  check(!!b, `seeded ${TGT_B.caseId} present (run seed-cases-s5 if missing)`)
  if (!a0 || !b) throw new Error('seed cases missing — aborting (npx tsx prisma/seed-cases-s5.ts)')

  // Idempotent re-upload via update path (no scalar fields → names untouched).
  for (const [kase, spec] of [[a0, TGT_A], [b, TGT_B]]) {
    const up = await postForm(`/patient_cases/update/${kase.guid}`, token, {}, spec.files)
    check(up.status === 200, `${spec.caseId} update+files → 200 (got ${up.status})`)
  }

  // Per-file asserts on both cases (detail JSON / disk / download bytes).
  for (const [kase, spec] of [[a0, TGT_A], [b, TGT_B]]) {
    const { body: det } = await jget(`/patient_cases/${kase.guid}`, token)
    const d = det.data
    check(!!d, `detail ${spec.caseId} → 200 (${d ? 'data' : 'missing'})`)
    for (const [field, fname] of spec.files) {
      const meta = FIELDS.find((f) => f.field === field)
      const stored = d?.[meta.detailKey]
      check(
        typeof stored === 'string' && stored.endsWith('.stl'),
        `${spec.caseId}/${field} detail key ${meta.detailKey} shows stored name (${stored ?? 'null'})`
      )
      if (!stored) continue
      // disk bytes
      const abs = path.join(STORAGE, kase.guid, stored)
      const onDisk = fs.existsSync(abs)
      check(onDisk, `${spec.caseId}/${field} file on disk (${stored})`)
      if (onDisk) {
        const h = sha(fs.readFileSync(abs))
        check(h === srcSha(fname), `${spec.caseId}/${field} disk sha256 == source ${path.basename(fname)}`)
      }
      // download bytes
      const dl = await download(token, kase.guid, field)
      check(dl.status === 200 && dl.sha === srcSha(fname),
        `${spec.caseId}/${field} /files download sha256 == source (${dl.status})`)
    }
  }

  // Negatives: auth gate, field whitelist, extension allow-list.
  const n1 = await download(null, a0.guid, 'stl_upper_file')
  check(n1.status === 401, `no-token download → 401 (got ${n1.status})`)
  const n2 = await download(token, a0.guid, 'evil_field')
  check(n2.status === 404, `non-whitelisted field → 404 (got ${n2.status})`)
  const fd = new FormData()
  fd.set('stl_upper_file', new Blob([Buffer.from('MZ fake exe')], { type: 'application/octet-stream' }), 'evil.exe')
  const nr = await fetch(`${API}/patient_cases/update/${a0.guid}`, {
    method: 'POST', headers: { authorization: `Bearer ${token}` }, body: fd,
  })
  check(nr.status === 422, `.exe upload → 422 allow-list (got ${nr.status})`)

  return { caseA: a0, caseB: b, token }
}

// ── Phase B: UI show + real browser download ───────────────────────────────
async function phaseB(cases) {
  console.log('== Phase B (UI): case-detail tiles + browser download ==')
  const browser = await chromium.launch({ executablePath: EXE, headless: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })

  // login (same as sibling e2e scripts)
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
  await page.locator('input.input').first().fill(SUPER)
  await page.locator('input[type="password"]').fill(PASS)
  await page.locator('button:has-text("SIGN IN")').click()
  await page.waitForURL('**/dashboard', { timeout: 15000 })

  for (const [kase, spec] of [[cases.caseA, TGT_A], [cases.caseB, TGT_B]]) {
    await page.goto(`${BASE}/case-detail/${kase.guid}`, { waitUntil: 'networkidle' })
    await page.locator('[data-testid="stl-tiles"]').waitFor({ state: 'visible', timeout: 15000 })

    for (const [field, fname] of spec.files) {
      const meta = FIELDS.find((f) => f.field === field)
      const tile = page.locator(`[data-testid="stl-tile-${meta.tile}"]`)
      await tile.waitFor({ state: 'visible' })
      // Detail key (byte), not form field (bite) — see FIELDS header.
      const { body } = await jget(`/patient_cases/${kase.guid}`, cases.token)
      const storedName = body.data?.[meta.detailKey]
      check(
        typeof storedName === 'string' && storedName.endsWith('.stl') &&
          (await tile.locator('p', { hasText: storedName }).count()) > 0,
        `UI ${spec.caseId}/${field} tile shows ${typeof storedName === 'string' ? storedName : '<<detail key missing>>'}`
      )
      if (typeof storedName !== 'string') continue // nothing to download — fail above already
      // real browser download → byte-hash vs source
      // Two buttons per tile now (View 3D + Download) — pin the download one.
      const btn = tile.getByRole('button', { name: /^Download/ })
      try {
        const [dl] = await Promise.all([
          page.waitForEvent('download', { timeout: 20000 }),
          btn.click(),
        ])
        const tmp = await dl.path()
        check(sha(fs.readFileSync(tmp)) === srcSha(fname),
          `UI ${spec.caseId}/${field} browser download sha256 == source`)
      } catch (e) {
        check(false, `UI ${spec.caseId}/${field} browser download (${e.message.split('\n')[0]})`)
      }
    }
    const shot = path.join(ART, `stl-${spec.caseId}.png`)
    await page.screenshot({ path: shot, fullPage: true })
    console.log(`       shot: ${shot}`)
  }
  await browser.close()
}

// ── run ────────────────────────────────────────────────────────────────────
const cases = await phaseA()
await phaseB(cases)

console.log('\n== Manual check (demo cases, kept permanently) ==')
console.log(`  S5-001 (2 STL tiles): ${BASE}/case-detail/${cases.caseA.guid}`)
console.log(`  S5-002 (4 STL tiles): ${BASE}/case-detail/${cases.caseB.guid}`)
console.log(`  Re-upload via UI:     ${BASE}/update-case/<guid> (STL file fields)`)

console.log(`\n${failures.length === 0 ? 'ALL PASSED' : `${failures.length} FAILED`}`)
process.exit(failures.length === 0 ? 0 : 1)
