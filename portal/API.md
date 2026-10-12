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