# ClearAlignersHub — API Documentation

## Authentication

### POST /api/auth/register
Self-register as doctor or patient. Admin role blocked.

**Body:** `{email, password, name, role?}`

**Response:** `{user: {id, email, name, role}}`

### POST /api/auth/login
Login with email/password. Sets httpOnly cookies.

**Body:** `{email, password}`

**Response:** `{user: {id, email, name, role}}`

### POST /api/auth/refresh
Refresh access token via refresh cookie.

### POST /api/auth/logout
Clear cookies.

### GET /api/auth/me
Get current user (auth required).

## Cases

### GET /api/cases
List cases. Admin sees all. Users see own.

**Query:** `?status=&search=&page=&limit=`

**Response:** `{cases: [...], pagination: {page, limit, total, totalPages}}`

### POST /api/cases
Create case.

**Body:** `{caseName, description?, patientName?, patientAge?, patientNotes?}`

### GET /api/cases/:id
Get single case with files + creator info.

### PATCH /api/cases/:id
Update case. Admin: status + notes. User: caseName/description/patient info.

### DELETE /api/cases/:id
Delete case (admin only).

## Files

### POST /api/files/upload
Upload file. Multipart: `caseId`, `file`, `fileType`, `description`.

### GET /api/files/case/:caseId
List files for a case.

### GET /api/files/:id/download
Download file.

### DELETE /api/files/:id
Delete file (admin or uploader).

## Admin

### GET /api/admin/users
List all users with case counts.

### POST /api/admin/invite
Create user + optional email invite. Body: `{email, name, role, sendEmail?}`

### PATCH /api/admin/users/:id/role
Change user role.

### PATCH /api/admin/users/:id/status
Toggle active/inactive.

### GET /api/admin/stats
Get stats: `{totalUsers, totalCases, pendingCases, inProgressCases, completedCases}`

## Chat

### GET /api/chat/conversations?caseId=
List conversations for a case.

### POST /api/chat/conversations
Create/get conversation for a case. Body: `{caseId}`.

### GET /api/chat/conversations/:id/messages
List messages (ascending).

### POST /api/chat/conversations/:id/messages
Send message. Body: `{content}`.

## Dashboard

### GET /api/admin/dashboard
Full user object (same shape as `GET /api/user/get_user_from_token`, incl. `cases_count`, `cases_1_count`…`cases_19_count`, `notifications_count`) plus the 16 live tile counters. Auth required (no extra permission — tiles are role-filtered client-side, recon §7.6).

## Case plans

Auth + permission where noted (`case-plans-*`); URLs accept guid or numeric id.

### GET /api/case_plans
List all plans (Laravel paginator, §5.7 row keys).

### GET /api/case_plans/:caseId
List plans for one case (array of §5.7 rows). Permission: `case-plans-list`.

### POST /api/case_plans/upload
Create plan(s), multipart. Fields: `p_case_id`, `case_plans` (JSON string of non-file rows), `ipr_chart_files[i]` (one per row), optional `ipr_chart_zip`. Permission: `case-plans-store` (or legacy `case-plan-update`).

### GET /api/case_plan_upload_detail/:id
Single plan detail (§5.7 row). Permission: `case-plans-detail`.

### POST /api/case_plans/upload/:id
Update one plan, multipart: `ipr_chart` (file), `simulation_link_url`, `text_notes`. Permission: `case-plans-update` (or `case-plan-update`).

### POST /api/case_plans/store
JSON/multipart create (non-file fields only: `p_case_id`, `simulation_link_url`, `text_notes`, …). Permission: `case-plans-store`.

### DELETE /api/case_plans/:id
Soft-style delete (row removed; files kept on disk). Permission: `case-plans-delete`.

### GET /api/uploads/pdf/:name
Serve a stored case-plan IPR chart / zip. Bearer auth only — **no `?token=`**, no permission slug (related-users scope: case creator, client, planner, QA, post-processing, super_admin). 404 on scope miss or path escape.

## Pending approvals

Auth + permission where noted (`pending-approvals-*`). Both spellings mount: `/api/pending_approvals` (recon, underscore) and `/api/pending-approvals` (FRONTEND-PROMPT, hyphen).

### GET /api/pending_approvals
List (Laravel paginator). Permission: `pending-approvals-list`.

### POST /api/pending_approvals/store
Create, multipart: `p_case_id`, `simulation_link_url`, `status` (`"1"` Approve / `"0"` Cancel, string), `ipr_chart` (file), `comments`. Permission: `pending-approvals-store`.

### GET /api/pending_approvals/:id
Detail. Permission: `pending-approvals-detail`.

### POST /api/pending_approvals/update/:id
Update, same multipart shape as store. Permission: `pending-approvals-update`.

### DELETE /api/pending_approvals/:id
Delete. Permission: `pending-approvals-delete`.

### GET /api/uploads/images/:name
Serve a stored approval IPR chart. Same auth + related-users scope as `/uploads/pdf/:name`.

## Notifications

### GET /api/notifications?current_page=N&paginate=yes
Laravel paginator of §5.8 rows for the **auth user only** (cross-user read = 404). No permission slug (none exists — recon §7).

### GET /api/notifications/:id
Detail (own rows only).

### POST /api/notifications/store
Create for `user_id`. **No permission slug** — role-gated: `super_admin` or `case_submission` only, else 403 (deviation D-4B-1). Body: `{title, body, url_action, user_id}`.

### POST /api/notifications_read_all
Mark all of the auth user's rows read (`is_read` + role counter columns). Self-scoped, no permission.