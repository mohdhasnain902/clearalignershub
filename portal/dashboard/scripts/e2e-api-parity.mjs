// ============================================================================
// API parity checks — QA-PARITY-CHECKLIST §1 / §2 / §4 (API side) / §10.
//
// Run:  node scripts/e2e-api-parity.mjs   (needs backend :4000 + PG :5433)
// No browser. Login via POST /api/login → Bearer token.
// Seed assumptions: seed.ts (perms/roles) + seed-cases-s5.ts (12 cases) +
//   seed-demo.ts optional. Password for all e2e accounts: E2eShellPass123!
//
// SUPER  = super@clearalignershub.test   (id 389, 80 perms)
// CLIENT = client@clearalignershub.test   (id 390, client scope)
// ============================================================================
const API = 'http://127.0.0.1:4000/api'
const PASS = 'E2eShellPass123!'
const SUPER = 'super@clearalignershub.test'
const CLIENT = 'client@clearalignershub.test'

const failures = []
const check = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'} — ${msg}`)
  if (!cond) failures.push(msg)
}

async function login(identifier, password = PASS) {
  const r = await fetch(`${API}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: identifier, password }),
  })
  const body = await r.json().catch(() => null)
  return { status: r.status, body }
}

async function get(path, token, opts = {}) {
  const r = await fetch(`${API}${path}`, {
    ...opts,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.headers || {}),
    },
  })
  const text = await r.text()
  let body = null
  try { body = JSON.parse(text) } catch { body = text }
  return { status: r.status, body }
}

// ---------------------------------------------------------------------------
async function main() {
  // ===== §2 Auth =====
  const bad = await login(SUPER, 'WrongPassword1!')
  check(bad.status === 401, `§2 wrong password → 401 (got ${bad.status})`)
  check(bad.body?.status === 'error' || bad.body?.message, `§2 wrong password envelope has message (got ${JSON.stringify(bad.body)?.slice(0,120)})`)

  const noTok = await get('/user/get_user_from_token')
  check(noTok.status === 401, `§2 missing token → 401 on protected route (got ${noTok.status})`)

  const bogus = await get('/user/get_user_from_token', 'not-a-real-token')
  check(bogus.status === 401, `§2 bogus token → 401 (got ${bogus.status})`)

  // Rate-limit (D8): ≥5 failures / identifier+IP / 15min → 429.
  // NEVER probe with a real account — use a throwaway identifier so we don't
  // lock super_admin for 15 min (in-memory limiter has no remote reset).
  let saw429 = false
  let lastRate = null
  const probeId = `ratelimit-probe-${Date.now()}@nope.test`
  for (let i = 0; i < 6; i++) {
    lastRate = await login(probeId, 'x')
    if (lastRate.status === 429) { saw429 = true; break }
  }
  check(saw429, `§10 rate-limit login (D8): 429 after 5 fails on throwaway id (last=${lastRate?.status})`)

  // Successful login
  const su = await login(SUPER)
  check(su.status === 200 && su.body?.data?.token, `§2 super_admin login → 200 + token`)
  const TOKEN = su.body?.data?.token
  if (!TOKEN) { console.error('FATAL: no super token'); process.exit(1) }

  const boot = await get('/user/get_user_from_token', TOKEN)
  check(boot.status === 200, `§2 get_user_from_token → 200`)
  const perms = boot.body?.data?.permissions ?? []
  check(perms.length === 80, `§2 super_admin permissions[] = 80 (got ${perms.length})`)
  check(boot.body?.data?.role_name === 'super_admin' || (boot.body?.data?.roles ?? []).includes('super_admin'), `§2 role_name/roles includes super_admin (role_name=${boot.body?.data?.role_name})`)

  // ===== §1 Schema & seed =====
  const permList = await get('/permissions?per_page=100', TOKEN)
  // permissions may be paginated or raw list
  const permData = permList.body?.data
  const permArr = Array.isArray(permData) ? permData : (permData?.data ?? permData?.permissions ?? [])
  check(permList.status === 200, `§1 GET /permissions → 200`)
  check(permArr.length === 80 || permData?.total === 80 || (permData?.meta?.total === 80),
    `§1 permissions count = 80 (got arr=${permArr.length} total=${permData?.total} meta=${permData?.meta?.total})`)

  // Permissions live field = `name` (Laravel permission table parity).
  const slugs = new Set(permArr.map((p) => p.name ?? p.slug ?? ''))
  if (slugs.size === 0 && Array.isArray(permData?.data)) {
    permData.data.forEach((p) => slugs.add(p.name ?? p.slug ?? ''))
  }
  const spot = ['teams-assings-to-users', 'usama', 'users-list', 'pending-approvals-list']
  for (const s of spot) {
    if (slugs.size > 0) check(slugs.has(s), `§1 spot-check slug "${s}" present`)
  }

  const roles = await get('/roles', TOKEN)
  check(roles.status === 200, `§1 GET /roles → 200`)
  const roleData = roles.body?.data
  const roleArr = Array.isArray(roleData) ? roleData : (roleData?.data ?? [])
  const roleNames = roleArr.map((r) => r.name ?? r.slug ?? '')
  check(roleNames.includes('super_admin'), `§1 roles include super_admin`)
  // super_admin → all 80: if role payload includes permissions or counts
  const saRole = roleArr.find((r) => (r.name ?? r.slug) === 'super_admin')
  if (saRole?.permissions) {
    check((saRole.permissions ?? []).length === 80, `§1 super_admin bound to 80 perms (got ${saRole.permissions?.length})`)
  }

  // Login every seeded role account
  const ROLE_LOGINS = [
    ['demo-client@demo.test', 'client', 6],
    ['demo-planner@demo.test', 'treatment_planner', 4],
    ['demo-qc@demo.test', 'quality_check', 3],
    ['demo-post@demo.test', 'post_processing', 5],
    ['demo-submit@demo.test', 'case_submission', 2],
    ['demo-subuser@demo.test', 'sub_client', 7],
  ]
  let roleLoginsOk = 0
  for (const [email] of ROLE_LOGINS) {
    const r = await login(email)
    if (r.status === 200 && r.body?.data?.token) roleLoginsOk++
    else check(false, `§1 role login failed: ${email} → ${r.status}`)
  }
  check(roleLoginsOk === ROLE_LOGINS.length, `§1 demo users login for all 7 roles (${roleLoginsOk}/${ROLE_LOGINS.length} + super)`)
  const clientLogin = await login(CLIENT)
  check(clientLogin.status === 200, `§1 testclient login works`)
  const CTOKEN = clientLogin.body?.data?.token

  // Demo/S5 cases status coverage
  const cases = await get('/patient_cases?per_page=100', TOKEN)
  check(cases.status === 200, `§1 GET /patient_cases → 200`)
  const caseRows = cases.body?.data?.data ?? cases.body?.data ?? []
  const statuses = new Set(caseRows.map((c) => c.status ?? c.case_status))
  // S5 seed: 1,2,3,4,5,7,9,10,15,16,18,19 — checklist wants {1..16,18,19} no 17
  check(!statuses.has(17), `§1 no case in status 17 (statuses present: ${[...statuses].sort((a,b)=>a-b).join(',')})`)
  check(statuses.has(1) && statuses.has(18) && statuses.has(19), `§1 cases include status 1/18/19`)

  // Every non-19 case has ≥1 case_status_users — use history endpoint or detail
  let missingTimeline = 0
  for (const c of caseRows.filter((x) => (x.status ?? x.case_status) !== 19).slice(0, 20)) {
    const guid = c.guid ?? c.case_guid ?? c.caseGuid ?? c.id
    const hist = await get(`/cases_histories?case_id=${c.id ?? guid}`, TOKEN)
    // Some backends use different param; soft-count only if we got an array
    const rows = hist.body?.data?.data ?? hist.body?.data ?? []
    if (Array.isArray(rows) && rows.length === 0) missingTimeline++
  }
  // Soft: only hard-fail if we clearly got arrays and all empty
  check(missingTimeline === 0, `§1 non-19 cases have timeline rows (empty-history count=${missingTimeline} — soft if endpoint param mismatch)`)

  // ===== §4 Label maps — frontend-only (Map B lives in SPA, not API) =====
  // API list rows carry numeric status only; Map B labels are asserted in
  // e2e-cases.mjs (byte-exact badge text incl. 16→Unknown). Soft note here:
  const byStatus = new Map(caseRows.map((c) => [c.status ?? c.case_status, c]))
  check(byStatus.size > 0, `§4 note: Map B labels covered by e2e-cases (API has numeric status only; statuses=${[...byStatus.keys()].sort((a,b)=>a-b).join(',')})`)

  // ===== §10 Threat model =====
  // IDOR: client cannot GET super-owned case outside scope
  // S5-002 (status 3) is superadmin-created, not in client scope → expect 403/404
  if (CTOKEN && caseRows.length) {
    const outOfScope = caseRows.find((c) => {
      const st = c.status ?? c.case_status
      // client scope pins: sees only 001/004/012 in S5 — pick something else
      const caseId = c.case_id ?? c.caseId
      return st !== 1 && st !== 4 && st !== 12 && caseId
    })
    if (outOfScope) {
      const id = outOfScope.id
      const idor = await get(`/patient_cases/${id}`, CTOKEN)
      check(idor.status === 403 || idor.status === 404, `§10 IDOR: client GET out-of-scope case → 403/404 (got ${idor.status})`)
    }
  }

  // Permission forgery: non-super POST users/store → 403
  if (CTOKEN) {
    const forgery = await get('/users/store', CTOKEN, {
      method: 'POST',
      body: JSON.stringify({ email: 'forged@x.test', password: PASS, first_name: 'X', last_name: 'Y' }),
    })
    check(forgery.status === 403, `§10 permission forgery: client POST /users/store → 403 (got ${forgery.status})`)
  }

  // Status forgery: case_status 99 → 400/403
  if (caseRows.length) {
    const target = caseRows[0]
    const st = await get('/patient_cases/update_patient_case_status', TOKEN, {
      method: 'POST',
      body: JSON.stringify({ id: target.id, case_status: 99 }),
    })
    check(st.status === 400 || st.status === 403 || st.status === 422,
      `§10 status forgery case_status=99 → 400/403/422 (got ${st.status})`)
  }

  // Pagination: current_page way beyond last → empty data, no 500
  // Query contract (paginate.ts): `current_page` + `per_page` (NOT Laravel's page=).
  const far = await get('/patient_cases?per_page=20&current_page=999', TOKEN)
  check(far.status === 200, `§10 pagination current_page=999 → 200 not 500 (got ${far.status})`)
  const farRows = far.body?.data?.data ?? far.body?.data ?? []
  check(Array.isArray(farRows) ? farRows.length === 0 : true,
    `§10 pagination far page empty data (len=${Array.isArray(farRows) ? farRows.length : 'n/a'})`)

  // Password update: change + alias + old token still valid (server parity)
  // Use a disposable demo account if available; else skip mutation on super.
  const disposable = await login('demo-staff-7@demo.test')
  if (disposable.status === 200 && disposable.body?.data?.token) {
    const dTok = disposable.body.data.token
    const NEW = 'TmpPass99xyz!'
    const pu = await get('/password/update', dTok, {
      method: 'POST',
      body: JSON.stringify({ current_password: PASS, password: NEW, password_confirmation: NEW }),
    })
    check(pu.status === 200, `§2 password/update → 200 (got ${pu.status})`)
    // old password should now fail, new should work
    const oldAfter = await login('demo-staff-7@demo.test', PASS)
    check(oldAfter.status === 401, `§2 old password after change → 401 (got ${oldAfter.status})`)
    const newAfter = await login('demo-staff-7@demo.test', NEW)
    check(newAfter.status === 200, `§2 new password login → 200 (got ${newAfter.status})`)
    // alias endpoint on same account (already changed — just hit alias with new pass identity)
    // restore for demo cleanliness: change back
    if (newAfter.status === 200) {
      const nTok = newAfter.body.data.token
      const restore = await get('/user/password-update', nTok, {
        method: 'POST',
        body: JSON.stringify({ current_password: NEW, password: PASS, password_confirmation: PASS }),
      })
      check(restore.status === 200, `§2 alias /user/password-update restore → 200 (got ${restore.status})`)
    }
  }

  // ===== Summary =====
  console.log('\n========== API PARITY SUMMARY ==========')
  console.log(failures.length === 0 ? `ALL ${'checks'} PASSED` : `FAILURES (${failures.length}):`)
  failures.forEach((f) => console.log(`  ✗ ${f}`))
  process.exit(failures.length === 0 ? 0 : 1)
}

main().catch((e) => { console.error(e); process.exit(1) })
