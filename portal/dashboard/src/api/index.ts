// ============================================================================
// API layer — FRONTEND-PROMPT §1 contract.
//   · base   : /api (Vite proxy → :4000 in dev, nginx in prod)
//   · auth   : bearer token in localStorage.token → Authorization header
//   · envelope: every response { message, data, status } — request() unwraps
//               to `data`; failures throw ApiError carrying envelope `message`
//   · 401    : clear token → redirect /login (login itself uses auth:false so
//              a bad password shows the message instead of reloading /login)
//   · writes : POST only (JSON or FormData — never set Content-Type on
//              FormData, the browser must add the multipart boundary)
// ============================================================================

const API_BASE = '/api'
const TOKEN_KEY = 'token'

/** localStorage token store (§1). Single owner of the key. */
export const tokenStore = {
  get: (): string | null => localStorage.getItem(TOKEN_KEY),
  set: (t: string): void => localStorage.setItem(TOKEN_KEY, t),
  clear: (): void => localStorage.removeItem(TOKEN_KEY),
}

/** Error carrying the envelope `message` + HTTP status (§1 UI-state: toast from envelope message). */
export class ApiError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

interface Envelope<T> {
  message: string
  data: T
  status: number
}

interface RequestOptions {
  // PUT included for the role-permissions extension endpoint (roles.ts uses
  // PUT to replace the attached set — the only non-POST write, extension-scoped).
  method?: 'GET' | 'POST' | 'DELETE' | 'PUT'
  /** Plain object → JSON body; FormData → multipart (no Content-Type header). */
  body?: unknown
  /** Attach bearer + 401-redirect handling. Login/bootstrap failures pass false where noted. */
  auth?: boolean
}

/**
 * Envelope-aware fetch. Returns `data` on success, throws ApiError otherwise.
 * 401 with auth=true: clear token → redirect /login (§1).
 */
export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true } = opts

  const headers: Record<string, string> = {}
  const token = tokenStore.get()
  if (auth && token) headers.Authorization = `Bearer ${token}`

  let payload: BodyInit | undefined
  if (body !== undefined) {
    if (body instanceof FormData) {
      payload = body // browser sets multipart boundary — do NOT touch Content-Type
    } else {
      headers['Content-Type'] = 'application/json'
      payload = JSON.stringify(body)
    }
  }

  const res = await fetch(`${API_BASE}${path}`, { method, headers, body: payload })

  // §1: 401 → clear token, redirect /login. Never for the login request itself
  // (auth=false): a wrong password must surface its envelope message, not reload.
  if (res.status === 401 && auth) {
    tokenStore.clear()
    if (!window.location.pathname.startsWith('/login')) window.location.assign('/login')
    throw new ApiError('Session expired', 401)
  }

  let env: Envelope<T> | null = null
  try {
    env = (await res.json()) as Envelope<T>
  } catch {
    /* non-JSON body — fall through to status-based error */
  }

  if (!res.ok) throw new ApiError(env?.message || `Request failed (${res.status})`, res.status)
  if (!env) throw new ApiError('Malformed response', res.status)
  return env.data
}

// ---------------------------------------------------------------------------
// Session user — bootstrap payload of GET /user/get_user_from_token:
// flat snake_case user (§5.3 / lib/userJson.ts) + roles[] + permissions[].
// Counts (cases_count, cases_0_count…cases_19_count, notifications_count, …)
// ride on the same object — access via userCount()/statusCount() helpers.
// ---------------------------------------------------------------------------
export interface SessionUser {
  id: number
  guid: string
  type: string | null
  is_active: number
  status: number
  company_id: number | null
  team_id: number | null
  client_id: number | null
  sub_client_id: number | null
  is_account_owner: number
  clinic_name: string | null
  username: string
  first_name: string
  last_name: string
  full_name: string
  email: string
  mobile_number: string | null
  phone: string | null
  country_name: string | null
  extra_cases: number
  monthly_target_cases: number
  monthly_total_cases: number
  is_8_hours_enabled: number
  notification_type: string | null
  profile_pic: string | null
  client_login_uri: string | null
  added_by: number | null
  created_by: number | null
  last_login: string | null
  device_token: string | null
  email_verified_at: string | null
  deleted_at: string | null
  created_at: string
  updated_at: string
  // Frequently-read counts promoted for type safety (rest live on the index).
  notifications_count: number
  cases_count: number
  // ROLE / PERMISSION slugs (bootstrap payload).
  roles: string[]
  permissions: string[]
  // F-05/F-19: Role.caseScope union + the statuses a stage role may see
  // (null = no status filter: all-scope or own-scope).
  case_scopes: string[]
  visible_statuses: number[] | null
  // COUNT bag: cases_N_count etc.
  [k: string]: unknown
}

/** Read any count field off the session user (missing → 0). */
export function userCount(user: SessionUser | null, key: string): number {
  if (!user) return 0
  const v = user[key]
  return typeof v === 'number' ? v : 0
}

/** cases_N_count shortcut (dashboard tile math: statusCount / cases_count). */
export function statusCount(user: SessionUser | null, status: number): number {
  return userCount(user, `cases_${status}_count`)
}

// ---------------------------------------------------------------------------
// Auth API (§4 login → data.token only; SPA bootstraps via get_user_from_token).
// ---------------------------------------------------------------------------
export const authApi = {
  /** identifier = email OR username, sent in the `email` field (backend contract). */
  login: (identifier: string, password: string) =>
    request<{ token: string }>('/login', {
      method: 'POST',
      body: { email: identifier, password },
      auth: false, // bad credentials must surface the envelope 401, not redirect
    }),
  me: () => request<SessionUser>('/user/get_user_from_token'),
  updatePassword: (body: {
    current_password: string
    password: string
    password_confirmation: string
  }) => request<null>('/password/update', { method: 'POST', body }),
}

// ---------------------------------------------------------------------------
// Dashboard feed (§5): GET /admin/dashboard — same user-json + counts shape as
// get_user_from_token minus roles/permissions (backend routes/dashboard.ts).
// Only the count bag (cases_count, cases_N_count) is read from this payload;
// role-based tile visibility always uses the session user's roles[].
// ---------------------------------------------------------------------------
export const dashboardApi = {
  get: () => request<SessionUser>('/admin/dashboard'),
}

// ---------------------------------------------------------------------------
// Screen-level API groups — signatures kept stable for the pages that consume
// them; each group is reworked to its real backend endpoint in its screen step
// (S5 cases/dashboard, S6 admin CRUD). Endpoints below are the prototype's.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Backend DTOs for the CRUD factory groups (backend/src/lib/crud.ts).
// Every list/detail row is snake_case (Prisma → JSON directly). List/detail
// come from the factory's Laravel paginator; store/update return the created
// or updated row in the envelope.
// ---------------------------------------------------------------------------

/** Common CRUD list row shape (snake_case, Laravel paginator data[]). */
export interface CrudRow {
  id: number
  name?: string
  description?: string
  email?: string
  created_at: string
  updated_at: string
  deleted_at?: string | null
  // Users-only extras (users.ts routes).
  username?: string
  first_name?: string
  last_name?: string
  is_admin?: number
  role_id?: number
  team_id?: number | null
  sub_client_id?: number | null
  monthly_target?: number | null
  mobile_number?: string | null
  // Permissions-only extras (permissions.ts routes).
  entity?: string
  action?: string
  code?: string
  // Teams-only extras (teams.ts routes).
  parent_team_id?: number | null
  // Sub-clients-only extras (subClients.ts routes).
  client_id?: number
  // Backend returns null (not undefined) for absent phone on several groups.
  phone?: string | null
  address?: string
  city?: string
  state?: string
  country?: string
  zip_code?: string
  // Cases-only extras (cases.ts routes — patientCaseListRow).
  guid?: string
  case_id?: string
  case_priority?: string
  case_status?: number
  status?: number
  start_date_time?: string
}

/** Legacy admin demo types — kept for AdminDashboard stats + invite flows. */
export interface UserType {
  id: string
  email: string
  name: string
  role: string
  monthlyTarget?: number
  mobileNumber?: string
  isActive?: boolean
  createdAt?: string
  roles?: { name: string; description?: string }[]
}

/** Legacy role shape for AdminDashboard — distinct from backend RoleDetail. */
export interface RoleType {
  id: string
  name: string
  description?: string
  createdAt: string
  _count?: { userRoles: number; rolePerms: number }
}

/** Legacy permission shape for AdminDashboard — distinct from backend PermissionRow. */
export interface PermissionType {
  id: string
  entity: string
  action: string
  code: string
  description?: string
}

export interface CaseFile {
  id: string
  caseId: string
  uploadedBy: string
  filePath: string
  fileName: string
  fileMime: string | null
  fileSize: number
  fileType: string
  description: string | null
  createdAt: string
  uploadedByUser?: { id: string; name: string; email: string }
}

export interface Case {
  id: string
  caseName: string
  description: string | null
  status: string
  createdBy: string
  patientName: string | null
  patientAge: number | null
  patientNotes: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
  createdByUser?: { id: string; name: string; email: string }
  files?: CaseFile[]
}

export interface PaginatedCases {
  cases: Case[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface Stats {
  totalUsers: number
  totalCases: number
  pendingCases: number
  inProgressCases: number
  completedCases: number
}

export const casesApi = {
  list: (params?: { status?: string; search?: string; page?: number; limit?: number }) => {
    const sp = new URLSearchParams()
    if (params?.status) sp.set('status', params.status)
    if (params?.search) sp.set('search', params.search)
    if (params?.page) sp.set('page', params.page.toString())
    if (params?.limit) sp.set('limit', params.limit.toString())
    const qs = sp.toString()
    return request<PaginatedCases>(`/cases${qs ? '?' + qs : ''}`)
  },
  get: (id: string) => request<Case>(`/cases/${id}`),
  create: (data: {
    caseName: string
    description?: string
    patientName?: string
    patientAge?: number
    patientNotes?: string
  }) => request<Case>('/cases', { method: 'POST', body: data }),
  update: (id: string, data: Record<string, unknown>) =>
    request<Case>(`/cases/${id}`, { method: 'POST', body: data }),
  delete: (id: string) => request<null>(`/cases/${id}`, { method: 'POST', body: { _method: 'DELETE' } }),
}

export const filesApi = {
  upload: (caseId: string, file: File, fileType: string, description?: string) => {
    const fd = new FormData()
    fd.append('caseId', caseId)
    fd.append('file', file)
    fd.append('fileType', fileType)
    if (description) fd.append('description', description)
    return request<unknown>('/files/upload', { method: 'POST', body: fd })
  },
  listForCase: (caseId: string) => request<CaseFile[]>(`/files/case/${caseId}`),
  download: (id: string) =>
    fetch(`${API_BASE}/files/${id}/download`, {
      headers: tokenStore.get() ? { Authorization: `Bearer ${tokenStore.get()}` } : {},
    }),
}

export const adminApi = {
  getUsers: () => request<UserType[]>('/admin/users'),
  inviteUser: (data: { email: string; name: string; role: string; sendEmail?: boolean }) =>
    request<{ tempPassword?: string }>('/admin/invite', { method: 'POST', body: data }),
  updateUserRole: (id: string, role: string) =>
    request<unknown>(`/admin/users/${id}/role`, { method: 'POST', body: { role } }),
  toggleUserStatus: (id: string, isActive: boolean) =>
    request<unknown>(`/admin/users/${id}/status`, { method: 'POST', body: { isActive } }),
  getStats: () => request<Stats>('/admin/stats'),
}

export const usersApi = {
  list: () => request<UserType[]>('/users'),
  create: (data: {
    email: string
    password: string
    name: string
    monthlyTarget?: number
    mobileNumber?: string
    roleName: string
  }) => request<unknown>('/users', { method: 'POST', body: data }),
  update: (id: string, data: Record<string, unknown>) =>
    request<unknown>(`/users/${id}`, { method: 'POST', body: data }),
  delete: (id: string) => request<unknown>(`/users/${id}`, { method: 'POST', body: { _method: 'DELETE' } }),
}

export const rolesApi = {
  list: () => request<RoleType[]>('/roles'),
  get: (name: string) => request<RoleType>(`/roles/${name}`),
  assignPermission: (name: string, code: string) =>
    request<unknown>(`/roles/${name}/permissions`, { method: 'POST', body: { permissionCode: code } }),
  removePermission: (name: string, code: string) =>
    request<unknown>(`/roles/${name}/permissions/${code}`, { method: 'POST', body: { _method: 'DELETE' } }),
  listPermissions: () => request<PermissionType[]>('/roles/permissions/all'),
}

// ============================================================================
// /patient_cases — S5 cases list (FRONTEND-PROMPT §6, backend routes/cases.ts
// GET /patient_cases + lib/filters.ts caseFilters).
//
// Distinct from the legacy `casesApi` above (CaseDetail/AdminDashboard depend
// on it; do NOT change its shape). The list screen needs the RAW Laravel
// paginator (§1 contract: footer reads prev_page_url/next_page_url/from/to/
// total), so this client returns the paginator envelope intact rather than
// unwrapping to an array.
// ============================================================================

/** §1 Laravel paginator links[] row (render not required; kept for parity). */
export interface PaginatorLink {
  url: string | null
  label: string
  active: boolean
}

/** §1 Laravel paginator shape used by every list screen. */
export interface LaravelPaginator<T> {
  current_page: number
  data: T[]
  first_page_url: string
  from: number | null
  last_page: number
  last_page_url: string
  links: PaginatorLink[]
  next_page_url: string | null
  path: string
  per_page: number
  prev_page_url: string | null
  to: number | null
  total: number
}

/** userBrief sub-object on list rows (routes/cases.ts userBrief()). */
export interface UserBrief {
  id: number
  guid: string
  username: string
  first_name: string | null
  last_name: string | null
  full_name: string | null
  email: string | null
  profile_pic: string | null
  clinic_name: string | null
  status: number
  /** G5: primary/first role name — null when unassigned. */
  role_name: string | null
}

/** §5.5 list row — exact backend listRow() key set (snake_case capture parity). */
export interface PatientCaseListRow {
  id: number
  guid: string
  client_id: number | null
  planner_id: number | null
  case_id: string
  status: number
  case_category: string | null
  case_category_type: string | null
  case_priority: string | null
  // string in the DB ('8 hrs', '16 hrs', 'Express setup delivery: 8 hrs');
  // countdown parseInt()s the leading number (lib/caseDisplay.ts).
  expected_time: string | null
  start_date_time: string | null
  name: string | null
  email: string | null
  age: number | null
  gender: string | null
  chief_complaint: string | null
  case_type: string | null
  assign_to: number | null
  created_at: string
  created_by: number | null
  created_user: UserBrief | null
  planner: UserBrief | null
}

/**
 * §6 filter params for GET /patient_cases. Only keys that are present are
 * put on the query string (quick filters send JUST their preset key);
 * the Filter button sends every key (empty strings included, matching the
 * bundle's axios-params-object emission — backend intOrNull('') → null).
 */
export interface CaseListQuery {
  /** Laravel current_page (transport; default 1). */
  page?: number
  /** Rows-per-page select: 5 | 10 | 20 (§1 footer). Default 5. */
  perPage?: number
  search?: string
  /** route :casestatus? segment (NOT the toolbar select — that is case_completed). */
  status?: string
  patient_name?: string
  clinic_name?: string
  date_from?: string
  date_to?: string
  case_type?: string
  /** Map F-A select value (stringified status id or ''). */
  case_completed?: string
  is_prority_cases?: string
  is_modification_cases?: string
  /** §10 sortable header (full scope 2026-10-19): whitelisted snake_case key. */
  sort_by?: string
  order?: 'asc' | 'desc'
}

export const patientCases = {
  /** §6 list: /patient_cases?paginate=yes&current_page=N&per_page=N + filters. */
  listLaravel: (q: CaseListQuery = {}) => {
    const sp = new URLSearchParams()
    // §1 transport: every list call is a Laravel paginator.
    sp.set('paginate', 'yes')
    sp.set('current_page', String(q.page ?? 1))
    sp.set('per_page', String(q.perPage ?? 5))
    // §6 filters — include only keys the caller supplied (undefined = omit;
    // '' = send empty, Filter-button parity).
    const filters: [string, string | undefined][] = [
      ['search', q.search],
      ['status', q.status],
      ['patient_name', q.patient_name],
      ['clinic_name', q.clinic_name],
      ['date_from', q.date_from],
      ['date_to', q.date_to],
      ['case_type', q.case_type],
      ['case_completed', q.case_completed],
      ['is_prority_cases', q.is_prority_cases],
      ['is_modification_cases', q.is_modification_cases],
      // §10 sort (whitelisted server-side; omitted when no header active).
      ['sort_by', q.sort_by],
      ['order', q.order],
    ]
    for (const [k, v] of filters) if (v !== undefined) sp.set(k, v)
    return request<LaravelPaginator<PatientCaseListRow>>(`/patient_cases?${sp}`)
  },

  // -------------------------------------------------------------------------
  // S6 case detail (FRONTEND-PROMPT §7) — GET detail + assign + Form A/B
  // status POST. Backend: portal/backend/src/routes/cases.ts caseDetailJson.
  // -------------------------------------------------------------------------

  /** §5.6 detail (62 keys). `id` = guid or numeric id in the URL. */
  getDetail: (id: string) => request<CaseDetail>(`/patient_cases/${id}`),

  /**
   * Q5 assign: POST /patient_cases/case_assign_to (perm patient-cases-case-assign-to).
   * `assign_role` selects the slot (planner | qa | post_processing); the server
   * validates the target by capability, not by role name.
   */
  assignTo: (payload: {
    p_case_id: string
    user_id: number
    assign_role?: 'planner' | 'qa' | 'post_processing'
    p_case_status?: string
  }) => request<CaseDetail>(`/patient_cases/case_assign_to`, { method: 'POST', body: payload }),

  /** F-10: the status options the API would accept for this case + actor. */
  transitions: (idOrGuid: string | number) =>
    request<{ to: number; label: string }[]>(`/patient_cases/${idOrGuid}/transitions`),

  /** F-11: assignable users for a slot (planner | qa | post_processing). */
  assignable: (kind: 'planner' | 'qa' | 'post_processing') =>
    request<UserBrief[]>(`/user/assignable/${kind}`),

  /**
   * Form A/B status POST: POST /patient_cases/update_patient_case_status
   * (multipart). `user_id` is accepted for parity but ignored server-side
   * (Q6 routing is authoritative). Form B extras: file
   * `stl_file_by_post_processing` OR link `stl_file_by_post_processing_we_transfer_link`.
   */
  updateStatus: (payload: FormData | Record<string, unknown>) =>
    request<CaseDetail>(`/patient_cases/update_patient_case_status`, { method: 'POST', body: payload }),

  /** D15 planner dropdown (RequireAuth only). Optional caseUid ignored server-side. */
  treatmentPlanners: (caseUid?: string) =>
    request<UserBrief[]>(
      `/user/treatment-planners${caseUid ? `?caseUid=${encodeURIComponent(caseUid)}` : ''}`,
    ),

  /** DELETE /patient_cases/:guid — soft delete (perm patient-cases-delete). */
  remove: (idOrGuid: string | number) =>
    request<void>(`/patient_cases/${idOrGuid}`, { method: 'DELETE' }),
}

// ---------------------------------------------------------------------------
// S9 completed cases (FRONTEND-PROMPT §4.8) — status-18 list, same §5.5 rows
// + paginator as /patient_cases. Path is singular `patient_case` (sic).
// Gate = patient-cases-list (backend requirePermission).
// ---------------------------------------------------------------------------

export const completedCasesApi = {
  /**
   * GET /patient_case/completed_cases — fixed status=18 server-side.
   * Accepts the same caseFilters keys as /patient_cases (search, patient_name,
   * case_type, date_from, date_to, …) but status/case_completed are ignored
   * by the backend (it ANDs STATUS.CASE_COMPLETED).
   */
  list: (q: { page?: number; perPage?: number; search?: string; patient_name?: string } & Record<string, string | number | undefined> = {}) => {
    const sp = new URLSearchParams()
    sp.set('paginate', 'yes')
    sp.set('current_page', String(q.page ?? 1))
    sp.set('per_page', String(q.perPage ?? 5))
    for (const [k, v] of Object.entries(q)) {
      if (k === 'page' || k === 'perPage') continue
      if (v !== undefined) sp.set(k, String(v))
    }
    return request<LaravelPaginator<PatientCaseListRow>>(`/patient_case/completed_cases?${sp}`)
  },
}

// ---------------------------------------------------------------------------
// S7 history + case plans (FRONTEND-PROMPT §8/§8A).
// ---------------------------------------------------------------------------

export const historyApi = {
  /**
   * §5.9 reduced rows: GET /cases_histories?paginate=yes&current_page=N&per_page=N
   * + historyFilters (search / case_completed / patient_name / …). RequireAuth
   * + IDOR scope only — no permission slug exists for this screen.
   */
  listLaravel: (q: { page?: number; perPage?: number } & Record<string, string | number | undefined> = {}) => {
    const sp = new URLSearchParams()
    sp.set('paginate', 'yes')
    sp.set('current_page', String(q.page ?? 1))
    sp.set('per_page', String(q.perPage ?? 10))
    for (const [k, v] of Object.entries(q)) {
      if (k === 'page' || k === 'perPage') continue
      if (v !== undefined) sp.set(k, String(v))
    }
    return request<LaravelPaginator<HistoryListRow>>(`/cases_histories?${sp}`)
  },
}

// ---------------------------------------------------------------------------
// S8 notifications (FRONTEND-PROMPT §11) — self-scoped; no permission slug
// exists (recon §7: never invent `notifications-*`). Read-all is own-rows only.
// ---------------------------------------------------------------------------

/** §5.8 snake_case notification row (routes/notifications.ts notifRow). */
export interface NotificationRow {
  id: number
  guid: string
  title: string
  body: string
  /** SPA route string — row click navigates here (FRONTEND §11). */
  url_action: string
  user_id: number
  is_read: number
  is_read_admin: number
  is_read_case_submission: number
  created_by: number | null
  is_admin_id: number | null
  created_at: string
  updated_at: string
}

export const notificationsApi = {
  /**
   * §11: GET /notifications?current_page=N&paginate=yes&per_page=N — own rows
   * only, no permission slug. Same Laravel paginator as every list screen.
   */
  list: (page = 1, perPage = 10) => {
    const sp = new URLSearchParams()
    sp.set('paginate', 'yes')
    sp.set('current_page', String(page))
    sp.set('per_page', String(perPage))
    return request<LaravelPaginator<NotificationRow>>(`/notifications?${sp}`)
  },

  /** §11: GET /notifications/:id — own row only; another user's = 404 (no leak). */
  detail: (id: string | number) => request<NotificationRow>(`/notifications/${id}`),

  /**
   * §11: POST /notifications_read_all — mark ALL own rows read. Self-scoped,
   * no permission slug. Clears is_read_admin / is_read_case_submission via
   * userJson (they mirror is_read). Staff-only creates (D-4B-1) are NOT
   * exposed in the SPA — this screen is list/read-only per recon zero-write.
   */
  markAllRead: () => request<null>('/notifications_read_all', { method: 'POST' }),
}

export const casePlansApi = {
  /**
   * GET /case_plans — all plans across cases (Laravel paginator). Perm case-plans-list.
   * Used by the /history "All plans" tab (FRONTEND-PROMPT §8 outer tab strip).
   */
  all: (q: { page?: number; perPage?: number } = {}) => {
    const sp = new URLSearchParams()
    sp.set('paginate', 'yes')
    sp.set('current_page', String(q.page ?? 1))
    sp.set('per_page', String(q.perPage ?? 15))
    return request<LaravelPaginator<CasePlanBrief>>(`/case_plans?${sp}`)
  },

  /** GET /case_plans/:caseId — plans for one case (array). Perm case-plans-list. */
  forCase: (caseId: string) => request<CasePlanBrief[]>(`/case_plans/${encodeURIComponent(caseId)}`),

  /** GET /case_plan_upload_detail/:id — single plan detail. */
  detail: (id: string | number) => request<CasePlanBrief>(`/case_plan_upload_detail/${id}`),

  /**
   * POST /case_plans/upload — multipart create (chart PDF/image + optional zip).
   * Perm: case-plans-store | case-plan-update (ANY-of).
   */
  upload: (caseId: string, files: FormData) => {
    files.append('p_case_id', caseId)
    return request<CasePlanBrief>('/case_plans/upload', { method: 'POST', body: files })
  },

  /** POST /case_plans/upload/:id — multipart update one plan. */
  uploadUpdate: (planId: string | number, files: FormData) =>
    request<CasePlanBrief>(`/case_plans/upload/${planId}`, { method: 'POST', body: files }),

  /** POST /case_plans/store — JSON create (no files). */
  store: (payload: Record<string, unknown>) =>
    request<CasePlanBrief>('/case_plans/store', { method: 'POST', body: payload }),

  /** POST /case_plans/:id with _method=DELETE — remove the row; files stay on disk. Perm case-plans-delete. */
  delete: (id: string | number) =>
    request<null>(`/case_plans/${id}`, { method: 'POST', body: { _method: 'DELETE' } }),
}

// ---------------------------------------------------------------------------
// S6 case-detail types — exact backend caseDetailJson / statusUserJson /
// imageJson / pdfJson key sets (routes/cases.ts).
// ---------------------------------------------------------------------------

export interface CaseImageRow {
  id: number
  guid: string
  p_case_id: number
  file_name: string
  type: string
  order: number
  status: number
  created_at: string
  updated_at: string
}

export interface CasePdfRow {
  id: number
  guid: string
  case_id: number
  file_name: string
  created_at: string
  updated_at: string
}

export interface CaseStatusComment {
  id: number
  guid: string
  body: string
  /** G2 alias — original SPA read `comments` (dangerouslySetInnerHTML). */
  comments: string
  created_at: string
}

export interface CaseStatusUserRow {
  id: number
  guid: string
  p_case_id: number
  user_id: number
  /** G3: actor who performed the transition (gates Branch-A status 15 via created_by===288). */
  created_by: number | null
  case_status: number
  status: number
  created_at: string
  updated_at: string
  user_detail: UserBrief | null
  cases_status_users_comments: CaseStatusComment[]
}

export interface PendingApprovalRow {
  id: number
  guid: string
  case_id: number
  user_id: number | null
  /** Original STRING parity: "1" Approve / "0" Cancel (never int). */
  status: string | null
  simulation_link_url: string | null
  ipr_chart: string | null
  comments: string | null
  created_by: number | null
  created_at: string
  updated_at: string
}

export const pendingApprovalsApi = {
  /** §8B: GET /pending_approvals — paginator, newest first. Perm pending-approvals-list. */
  list: (page = 1, perPage = 10) => {
    const sp = new URLSearchParams()
    sp.set('paginate', 'yes')
    sp.set('current_page', String(page))
    sp.set('per_page', String(perPage))
    return request<LaravelPaginator<PendingApprovalRow>>(`/pending_approvals?${sp}`)
  },

  /** §8B: GET /pending_approvals/:id — by numeric id or guid. Perm pending-approvals-detail. */
  detail: (idOrGuid: string | number) =>
    request<PendingApprovalRow>(`/pending_approvals/${encodeURIComponent(String(idOrGuid))}`),

  /**
   * §8B: POST /pending_approvals/store — multipart create.
   * FormData keys: p_case_id (case guid OR numeric id) · simulation_link_url ·
   * status ("1"|"0" required) · comments · optional ipr_chart (pdf/jpg/png/webp).
   */
  store: (form: FormData) =>
    request<PendingApprovalRow>('/pending_approvals/store', { method: 'POST', body: form }),

  /** §8B: POST /pending_approvals/update/:id — multipart update, same keys as store (all optional). */
  update: (idOrGuid: string | number, form: FormData) =>
    request<PendingApprovalRow>(
      `/pending_approvals/update/${encodeURIComponent(String(idOrGuid))}`,
      { method: 'POST', body: form },
    ),

  /** §8B: DELETE /pending_approvals/:id — real HTTP DELETE (not _method override). */
  remove: (idOrGuid: string | number) =>
    request<null>(`/pending_approvals/${encodeURIComponent(String(idOrGuid))}`, {
      method: 'DELETE',
    }),
}

export interface CasePlanBrief {
  id: number
  guid: string
  p_case_id: number
  upper_aligner_count: number | null
  lower_aligner_count: number | null
  status: number
  text_notes: string | null
  simulation_link_url: string | null
  ipr_chart: string | null
  container_file: string | null
  zip_file: string | null
  created_by: number | null
  created_at: string
  updated_at: string
}

/** §5.9 reduced history row (historyRow in routes/cases.ts). */
export interface HistoryListRow {
  id: number
  guid: string
  name: string | null
  case_id: string | null
  gender: string | null
  status: number
  case_priority: string | null
  start_date_time: string | null
  created_at: string
}

/** §5.6 detail — 62 top-level keys (incl. sic stl_byte_scan_file). */
export interface CaseDetail {
  id: number
  guid: string
  created_by: number | null
  client_id: number | null
  sub_client_id: number | null
  verified_by_client: number | null
  new_status_label: string | null
  status: number
  status_label: string | null
  case_id: string | null
  case_category: string | null
  case_category_type: string | null
  case_priority: string | null
  expected_time: string | null
  start_date_time: string | null
  case_doctor: string | null
  case_version: number | null
  scan_version: number | null
  arch: string | null
  case_type: string | null
  tooth_label_format: string | null
  setup_type: string | null
  attachments: string | null
  extraction: string | null
  ipr: string | null
  name: string | null
  email: string | null
  phone: string | null
  age: number | null
  gender: string | null
  patient_location: string | null
  treatment_plan: string | null
  treatment_plan_image: string | null
  treatment_plan_pdf: string | null
  treatment_plan_zip: string | null
  chief_complaint: string | null
  chief_complaint_image: string | null
  chief_complaint_pdf: string | null
  chief_complaint_zip: string | null
  stl_files_storage_location: string | null
  stl_upper_file: string | null
  stl_lower_file: string | null
  /** sic: API key = byte, column = Bite */
  stl_byte_scan_file: string | null
  stl_byte_scan_file2: string | null
  planner_id: number | null
  assign_to: number | null
  qa_id: number | null
  post_processing_id: number | null
  stl_file_by_post_processing: string | null
  container_file_by_post_processing: string | null
  stl_file_by_post_processing_we_transfer_link: string | null
  start_date_time_timestamp_string: string | null
  created_by_admin: number | null
  deleted_at: string | null
  updated_at: string
  created_at: string
  users: unknown | null
  images: CaseImageRow[]
  xrays: CaseImageRow[]
  pdfs: CasePdfRow[]
  created_user: UserBrief | null
  case_plans: CasePlanBrief[]
  case_status_users: CaseStatusUserRow[]
  planner: UserBrief | null
  qa: UserBrief | null
  post_processing: UserBrief | null
}

// ============================================================================
// CRUD factory clients — backend/src/lib/crud.ts (Phase 4 Step 2).
// Route surface per group (mounted at /api/{base} in index.ts):
//   GET    /{base}?paginate=yes&current_page=N&per_page=N&{filters}  → LaravelPaginator<Row>
//   POST   /{base}/store            { …snake_case… }               → Row
//   GET    /{base}/:id              → Row
//   POST   /{base}/update/:id       { …snake_case… }               → Row   (POST-only, §1)
//   DELETE /{base}/:id                                                 (real HTTP DELETE)
//   GET    /{base}/all              → Row[]   (no paginator; for dropdowns)
// Writes are POST-only (§1); the only real HTTP DELETE is /{base}/:id.
// ============================================================================

/** Shared Laravel query builder — mirrors patientCases/list patterns. */
function crudListQuery(q: {
  page?: number
  perPage?: number
  search?: string
} & Record<string, string | number | undefined>): URLSearchParams {
  const sp = new URLSearchParams()
  sp.set('paginate', 'yes')
  sp.set('current_page', String(q.page ?? 1))
  sp.set('per_page', String(q.perPage ?? 10))
  if (q.search) sp.set('search', q.search)
  for (const [k, v] of Object.entries(q)) {
    if (k === 'page' || k === 'perPage' || k === 'search') continue
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v))
  }
  return sp
}

/** Generic CRUD client factory — one per backend group. */
function crudClient<Row extends CrudRow>(base: string) {
  // request() already prepends API_BASE ("/api"), so base must NOT include it.
  const b = `/${base}`
  return {
    list: (q: Parameters<typeof crudListQuery>[0] = {}) =>
      request<LaravelPaginator<Row>>(`${b}?${crudListQuery(q)}`),
    all: () => request<Row[]>(`${b}/all`),
    get: (id: number | string) => request<Row>(`${b}/${id}`),
    store: (data: Record<string, unknown>) =>
      request<Row>(`${b}/store`, { method: 'POST', body: data }),
    update: (id: number | string, data: Record<string, unknown>) =>
      request<Row>(`${b}/update/${id}`, { method: 'POST', body: data }),
    remove: (id: number | string) =>
      request<void>(`${b}/${id}`, { method: 'DELETE' }),
  }
}

// Row shapes below mirror the REAL backend JSON (backend/src/routes/*.ts §5.4),
// not guesses. Each factory group has its own map function — see permissions.ts,
// teams.ts, subClients.ts, users.ts (listRow), roles.ts (roleJson).

export interface PermissionRow extends CrudRow {
  // §5.4 Permission: name, guard_name, created/updated/deleted_at. No entity/
  // action/code — those keys were a guess and are wrong; see permissions.ts.
  name: string
  guard_name: string
}
export const permissionsApi = crudClient<PermissionRow>('permissions')

export interface TeamRow extends CrudRow {
  // §5.4 Team: name, logo, created_by, status, created/updated_at. No deleted_at
  // in the capture. Team.name is NOT unique (teams.ts uniqueField: undefined).
  name: string
  logo: string | null
  created_by: number
  status: number
}
export const teamsApi = crudClient<TeamRow>('teams')

export interface SubClientRow extends CrudRow {
  // subClients.ts subClientJson: name, client_id, status, created_by, …
  // Row shape was NOT captured in recon (gap) — modeled on Team + schema.
  name: string
  client_id: number
  status: number
  created_by: number
}
export const subClientsApi = crudClient<SubClientRow>('sub-clients')

export interface UserCrudRow extends CrudRow {
  // users.ts listRow — reduced §5.3 projection. NO role_id/team_id/is_admin;
  // roles/teams arrive as nested arrays + derived role_name / permissions[].
  username: string
  first_name: string
  last_name: string
  email: string
  mobile_number: string | null
  phone: string | null
  profile_pic: string | null
  status: number
  team_id: number | null
  role_name: string | null
  roles: { id: number; guid?: string; name: string; guard_name: string }[]
  teams: { id: number; guid?: string; name: string; logo?: string | null; status?: number }[]
  permissions: string[] // role ∪ direct (RBAC payload)
  // Detail GET only: direct UserPermission slugs (form prefill; absent on list).
  direct_permissions?: string[]
  notifications_admin_count?: number
  notifications_case_submission_count?: number
}
export const usersCrudApi = crudClient<UserCrudRow>('users')

export interface RoleCrudRow extends CrudRow {
  // roles.ts roleJson: name, guard_name, created/updated/deleted_at.
  // NO description column — that key was a guess and is wrong.
  name: string
  guard_name: string
  // F-05/F-06: "all" | "own" | "stage" — how much of the case table the role sees.
  case_scope?: string
}
export const rolesCrudApi = crudClient<RoleCrudRow>('roles')

// ---------------------------------------------------------------------------
// Role ↔ permission assignment (extension, 2026-10-20 — backend roles.ts
// rolesExtrasRouter): GET /roles/:id/permissions → attached rows,
// PUT /roles/:id/permissions { permission_ids: number[] } → replaces the full
// set transactionally (empty array clears; 422 on unknown ids).
// Gates: GET needs `roles-detail`, PUT needs `roles-update`.
// ---------------------------------------------------------------------------
export interface RolePermissionRow {
  id: number
  name: string
  guard_name: string
}

export const rolePermissionsApi = {
  get: (roleId: number | string) => request<RolePermissionRow[]>(`/roles/${roleId}/permissions`),
  replace: (roleId: number | string, permissionIds: number[]) =>
    request<RolePermissionRow[]>(`/roles/${roleId}/permissions`, {
      method: 'PUT',
      body: { permission_ids: permissionIds },
    }),
}

/** Cases list/detail (distinct from the legacy `casesApi` above — do NOT change that shape). */
export const patientCasesCrudApi = {
  list: (q: {
    page?: number
    perPage?: number
    search?: string
    status?: string
    patient_name?: string
  } & Record<string, string | number | undefined> = {}) =>
    request<LaravelPaginator<CrudRow>>(`/patient_cases?${crudListQuery(q)}`),
  get: (id: number | string) => request<CaseDetail>(`/patient_cases/${id}`),
}

/**
 * Cases write client — multipart POST-only (FRONTEND-PROMPT §1: only real
 * HTTP DELETE is `/{base}/:id`; create/update go through POST store/update).
 *
 * Backend contract (backend/src/routes/cases.ts):
 *   POST /api/patient_cases/store            multipart, perm patient-cases-store
 *   POST /api/patient_cases/update/:guid     multipart, perm patient-cases-update
 *   DELETE /api/patient_cases/:guid          soft delete, perm patient-cases-delete
 *
 * Scalar text fields ride as FormData entries; file fields as named blobs
 * (multer.any() + applyUploads). super_admin must supply case_id on create (D21).
 * age / case_version / scan_version are coerced to int server-side.
 */
export interface CaseScalarBody {
  name: string
  email?: string
  phone?: string
  gender?: string
  age?: number | null
  patient_location?: string
  case_type?: string
  arch?: string
  expected_time?: string
  tooth_label_format?: string
  attachments?: string
  ipr?: string
  extraction?: string
  chief_complaint?: string
  treatment_plan?: string
  case_id?: string
  case_category?: string
  case_category_type?: string
  case_priority?: string
  case_doctor?: string
  start_date_time?: string
  stl_files_storage_location?: string
  setup_type?: string
  case_version?: number | null
  scan_version?: number | null
  client_id?: number | null
  sub_client_id?: number | null
}

/**
 * File field names accepted by applyUploads (cases.ts:454-497).
 * Values are the selected File objects; multi-select keys map to File[].
 */
export interface CaseUploadFiles {
  // singles are File | File[]: UI passes one File, write-api also accepts File[]
  stl_upper_file?: File | File[]
  stl_lower_file?: File | File[]
  stl_bite_scan_file?: File | File[]
  stl_bite_scan_file2?: File | File[]
  chief_complaint_file?: File | File[]
  treatment_plan_file?: File | File[]
  xray_images?: File[]
  patient_images?: File[]
}

/** Build a multipart body from scalars + files. Empty strings are omitted. */
function buildCaseFormData(body: CaseScalarBody, files?: CaseUploadFiles): FormData {
  const fd = new FormData()
  for (const [k, v] of Object.entries(body)) {
    if (v === undefined || v === null || v === '') continue
    fd.append(k, String(v))
  }
  if (files) {
    for (const [key, val] of Object.entries(files)) {
      // singles arrive as File, multi-select as File[]
      const list = Array.isArray(val) ? val : val ? [val] : []
      for (const f of list) fd.append(key, f)
    }
  }
  return fd
}

/** POST-only multipart create/update (do NOT convert to JSON — uploads break). */
export const patientCasesWriteApi = {
  store: (body: CaseScalarBody, files?: CaseUploadFiles) =>
    request<CaseDetail>(`/patient_cases/store`, {
      method: 'POST',
      body: buildCaseFormData(body, files),
    }),
  update: (
    id: number | string,
    body: Partial<CaseScalarBody>,
    files?: CaseUploadFiles,
  ) =>
    request<CaseDetail>(`/patient_cases/update/${id}`, {
      method: 'POST',
      body: buildCaseFormData(body as CaseScalarBody, files),
    }),
}
