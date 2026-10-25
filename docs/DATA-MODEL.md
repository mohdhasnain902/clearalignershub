# ClearAlignersHub — Data Model

**Target:** PostgreSQL via Prisma (`portal/backend/prisma/schema.prisma`) · **Spec source:** blueprint §7 (status), §10 (ERD); recon §5 (row schemas), §7 (permissions), §6 (enums).

Conventions: every core entity has `id Int @id @default(autoincrement())` + `guid String @unique @default(uuid())` + `createdAt/updatedAt` + optional `deletedAt` (soft delete, parity). Public URLs use `guid`; FKs use `id`.

---

## 1. Enumerations

### 1.1 CaseStatus — 19 states (canonical; blueprint §7.1 — labels are API-side canonical only, UI uses §1.2 maps)

| id | label | id | label |
|---|---|---|---|
| 1 | New Case | 11 | Stl files ready |
| 2 | In Planning | 12 | Container files ready |
| 3 | Ready for QA | 13 | Need Stl File Modifications |
| 4 | Need More Info | 14 | Need Container File Modifications |
| 5 | Case updated by ortho | 15 | Pending direct printing files |
| 6 | Rejected By QA | 16 | Direct printing files ready |
| 7 | Pending Ortho Check | 17 | Need direct printing files Modifications *(dead value — kept for filter parity, no writer)* |
| 8 | Need Modifications | 18 | Case completed |
| 9 | Pending Step Files | 19 | Canceled Case |
| 10 | Pending Container files | | |

Stored as `Int` on entities (not a PG enum) so 17 can exist without a writer — matches original (`status` was an int column).

### 1.2 Frontend label maps (defined in `dashboard/src/status/`, NOT stored)

- **Canonical** — table above.
- **Map T** (tables): 1–18 canonical; 19 → `""` (verbatim quirk); sub-header chip variant omits 16/17.
- **Map F-A** (`/cases` filter, 17 options): `Select ` + 1–15 (15 = `Approved Plan`) + 19 `Canceled Case` + 18 `Case completed` (no 16/17).
- **Map F-B** (`/history` filter, 18 options): `Select ` + 1–18 (15 = `Pending direct printing files`, no 19).
- **Map B** (case-detail badge `oB`): 1–15 + 18 + 19 (5 = `Case Updated by Ortho`, 15 = `Approve Plan`, 19 = `Case Canceled`); 16/17 → renders blank.
- **Map TILE** (17 dashboard tiles): blueprint §7.6 label table verbatim.

### 1.3 Domain option enums (recon §6, verbatim incl. sic)

- `CaseType`: `(3-3)`, `(5-5)`, `Full arch correction`
- `Arch`: `Upper only`, `Lower only`, `Both Arch`
- `ExpectedTime`: `Express setup delivery: 8 hrs (This option is paid)`, `Super Setup Delivery: 24 hrs`, `Normal Setup Delivery: 48 hrs`
- `ToothLabelFormat`: `Universal notation`, `FDI Notation`, `Parlmer Notation` *(sic — store verbatim)*
- `PatientLocation`: `Overseas(No IPR, No Attachments, No Extraction)`, `Travelling (IPR/Attachments/Extraction at early steps)`, `Local (Customized)`
- `Gender`: `Male`, `Female`, `Other`
- `YesNo`: `Yes`, `No`
- `CasePriority`: `normal` | `urgent` | `modification` (drives `/cases` quick filters: Urgent cases / Cases Modifications / Need More Info / Updated By Ortho — confirm mapping at build: `is_prority_cases`, `is_modification_cases` filters + `case_priority` column from recon §5.5).

---

## 2. Roles (7) — seeded, immutable slugs

`super_admin`, `case_submission`, `quality_check`, `treatment_planner`, `post_processing`, `client`, `sub_client` (blueprint §2).

`Role { id, guid, name (= slug), guardName="api", deletedAt }` · join `UserRole`.

## 3. Permissions (80) — exact slugs (recon §7)

```
CRUD 5-each × 9 groups (45):        users-{list,store,detail,update,delete}
                                     roles-{list,store,detail,update,delete}
                                     permissions-{list,store,detail,update,delete}
                                     pending-approvals-{list,store,detail,update,delete}
                                     modification-receiveds-{list,store,detail,update,delete}
                                     need-more-info-{list,store,detail,update,delete}
                                     step-file-ready-{list,store,detail,update,delete}
                                     case-plans-{list,store,update,detail,delete}
                                     simulations-{detail,store,delete,update,list}
```

```
patient-cases:  patient-cases-list, -store, -detail, -update, -delete, -case-assign-to   (6)
teams:          teams-list, -store, -detail, -update, -delete, teams-assings-to-users (sic) (6)
sub-client:     sub-client-list, -store, -detail, -update, -delete                       (5)
workflow (9):   approve-planner-case, need-more-case-info, reject-planner-case,
                need-case-modification, reject-case-by-ortho, approve-case-by-ortho,
                case-step-files-modification, case-complete, ready-for-qa
file/misc (8):  reset-password, upload-stl-file, check-stl-files, update-case-info,
                upload-container-file, case-container-files-modification,
                case-plan-update, case-plan-upload
stray (1):      usama
```
**45 + 6 + 6 + 5 + 9 + 8 + 1 = 80 ✓** — seed all 80 verbatim (`name` = slug, `guardName="api"` — live portal guard; recon 2026-10-21). `usama` exists, gates nothing (deviation D6).

**Role → permission seed assignment** (derived from blueprint §2 duty column + transition perms; refine during build only if QA finds a gap):

| Role | Permissions |
|---|---|
| `super_admin` | all 80 |
| `case_submission` | patient-cases-* (6), users-list, notifications (role-scoped, none), `ready-for-qa`, `need-more-case-info`, `update-case-info`, sub-client list/detail, teams list |
| `quality_check` | patient-cases-* , `ready-for-qa`, `reject-planner-case`, `approve-planner-case`, `need-more-case-info`, `update-case-info`, `need-case-modification` |
| `treatment_planner` | patient-cases-* , `approve-planner-case`, `reject-planner-case`, `need-case-modification`, `case-plans-*`, `simulations-*`, `check-stl-files` |
| `post_processing` | patient-cases-list/-detail/-update, `upload-stl-file`, `upload-container-file`, `case-step-files-modification`, `case-container-files-modification`, `case-plans-*` |
| `client` | patient-cases-* (incl. store), `approve-case-by-ortho`, `reject-case-by-ortho`, `case-complete`, `patient-cases-case-assign-to` |
| `sub_client` | mirrors `client` (blueprint §2 row 7) |

*Blueprint only proves which slugs gate which transition; exact per-role bundles beyond `super_admin` were not captured (recon bootstrap showed 80 for super_admin, 34 for the capture account). This table is a best-effort reconstruction — QA checklist §6 (screen gating) + §3 (transition reachability) verify and correct role assignments, not guessed here.*

---

## 4. Entity relationship (blueprint §10)

```
User ──< UserTeam >── Team
User ──< UserRole >── Role ──< RolePermission >── Permission (80)
User ──< Notification
User (client) ──< SubClient
SubClient ──< PatientCase
PatientCase ──< Image | Xray | Pdf | CasePlan | CaseStatusUser
PatientCase ──> planner_id / qa_id / post_processing_id / client_id → User
CasePlan ──< Simulation
PendingApproval ──> PatientCase
```

---

## 5. Models (Prisma sketch)

```prisma
model User {
  id Int @id @default(autoincrement())
  guid String @unique @default(uuid())
  username String @unique
  email String @unique
  passwordHash String
  firstName String; lastName String; fullName String
  mobileNumber String?; phone String?; countryName String?
  type String?; is_active Int @default(1); status Int @default(1)
  companyId Int?; teamId Int?; clientId Int?; subClientId Int?
  is_account_owner Int @default(0); clinicName String?
  extraCases Int @default(0); monthlyTargetCases Int @default(0)
  monthlyTotalCases Int @default(0); is8HoursEnabled Int @default(0)
  notificationType String?; profilePic String?; clientLoginUri String?
  addedBy Int?; createdBy Int?; lastLogin DateTime?
  emailVerifiedAt DateTime?; deletedAt DateTime?
  createdAt DateTime @default(now()); updatedAt DateTime @updatedAt

  roles UserRole[]; teams UserTeam[]
  notifications Notification[]
  subClients SubClient[]              // client user → sub-clients
  assignedCases PatientCase[] @relation("PlannerCases")
  qaCases PatientCase[] @relation("QACases")
  postCases PatientCase[] @relation("PostCases")
  submittedCases PatientCase[] @relation("CreatorCases")
}

model Role { id, guid, name @unique, guardName @default("api"), deletedAt,
             users UserRole[], permissions RolePermission[] }
model Permission { id, guid, name @unique, guardName @default("api"), deletedAt,
                   roles RolePermission[], users UserPermission[] }
model UserRole { userId, roleId, @@id([userId, roleId]) }
model RolePermission { roleId, permissionId, @@id([roleId, permissionId]) }
model UserPermission { userId, permissionId, @@id([userId, permissionId]) } // direct grants (user-form checkboxes)

model Team { id, guid, name, logo?, createdBy, status Int @default(1),
             deletedAt?, users UserTeam[], }
model UserTeam { userId, teamId, @@id([userId, teamId]) }

model SubClient { id, guid, name, clientId (owner User), status, deletedAt?,
                  cases PatientCase[], createdBy, createdAt, updatedAt }

model PatientCase {                      // aggregate root, recon §5.6 (62 keys)
  id Int; guid String @unique
  createdBy Int  → created_user
  clientId Int?   // owning client user
  subClientId Int?
  caseId String?                    // human case id, `GET /check_case_id/:caseId`
  status Int @default(1)
  caseCategory String?; caseCategoryType String?; casePriority String?
  expectedTime String?; startDateDateTime String?
  caseDoctor String?; caseVersion Int?; scanVersion Int?; arch String?
  caseType String?; toothLabelFormat String?; setupType String?
  attachments String?; extraction String?; ipr String?       // Yes/No
  name String; email String?; phone String?; age Int?; gender String?
  patientLocation String?; treatmentPlan String?
  treatmentPlanImage/Pdf/Zip String?
  chiefComplaint String?; chiefComplaintImage/Pdf/Zip String?
  stlFilesStorageLocation String?   // 3Shape, Medit, Itero, CsConnect, Opera, Dexis,
                                    // Dscore, Owandy, AlliedStar, Shining
  stlUpperFile String; stlLowerFile String; stlBiteScanFile String?; stlBiteScanFile2 String?
  plannerId Int?; assignTo Int?; qaId Int?; postProcessingId Int?
  stlFileByPostProcessing String?; containerFileByPostProcessing String?
  stlFileByPostProcessingWeTransferLink String?
  verifiedByClient Int @default(0); createdByAdmin Int?; deletedAt?
  createdAt/updatedAt
  images Image[]; xrays Xray[]; pdfs Pdf[]; casePlans CasePlan[]
  caseStatusUsers CaseStatusUser[]; pendingApprovals PendingApproval[]
}

model Image  { id, guid, pCaseId → PatientCase, fileName, type?, order Int, status, timestamps }
model Xray   { id, guid, pCaseId → PatientCase, fileName, type?, order Int, status, timestamps }
model Pdf    { id, guid, caseId → PatientCase, fileName, timestamps }

model CaseStatusUser {                   // history timeline row (Q4: server-written)
  id, guid, pCaseId → PatientCase, userId → User, caseStatus Int, status Int @default(1),
  comments CaseStatusComment[]
  user_detail: resolved at read time via User include (recon §5.6)
  createdAt/updatedAt
}
model CaseStatusComment {                // cases_status_users_comments[]
  id, guid, caseStatusUserId → CaseStatusUser, body (HTML/text), createdAt
}

model CasePlan { id, guid, pCaseId → PatientCase,
  upperAlignerCount Int?; lowerAlignerCount Int?; status Int @default(1)
  textNotes String?; simulationLinkUrl String?; iprChart String?
  containerFile String?; zipFile String?; createdBy Int?
  simulations Simulation[]
  // two update paths: /case_plans/update/:id AND /case_plans/upload/:id
  // (permissions case-plans-update + case-plan-upload + case-plan-update)
}
model Simulation { id, guid, casePlanId, url?, fileName?, status, timestamps }

model PendingApproval { id, guid, caseId → PatientCase, userId?, status, body/fields TBD at build,
  createdBy, timestamps }

model Notification { id, guid, title, body, urlAction, userId → User, isRead Int,
  isReadAdmin Int, isReadCaseSubmission Int, createdBy?, isAdminId Int?, timestamps }
// no Notification permission — access is role/user-scoped (blueprint §2)
```

Indexes: `PatientCase(status)`, `PatientCase(casePriority)`, `PatientCase(createdBy)`, `PatientCase(subClientId)`, `CaseStatusUser(pCaseId, createdAt)`, `Notification(userId, isRead)`, `User(username)`, all `guid @unique`.

---

## 6. Counters (computed, never stored)

`cases_count`, `cases_N_count` (N=1..19, dashboard tiles) and the user-object counts (`my_cases_count`, `planner_casses_count` *(sic)*, `qa_cases_count`, `post_processing_cases_count`, `completed_cases_count`, … recon §2/§5.3) are **SQL `COUNT` at request time** in `GET /admin/dashboard` / `/user/get_user_from_token` — parity with recon gotcha #8 (server-side precompute, but per-request, no cache table).

---

## 7. Seed plan (end of build — decided: old demo data deleted first)

1. **Permissions:** all 80 slugs.
2. **Roles:** the 7, bound per §3 table.
3. **Users (one per role):** `admin@clearalignershub.test` (super_admin), `submission@…`, `qa@…`, `planner@…`, `post@…`, `clinic@…` (client), `subclinic@…` (sub_client). Password `Passw0rd!` demo only.
4. **Teams:** 2–3 · **SubClients:** 2.
5. **Cases (~15):** distributed across statuses 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,18,19 (skip 17 — dead) with full `case_status_users` timelines, a couple of images/pdfs, one case plan, so every tile/filter/timeline has data.
6. Old `portal/prisma/seed.ts` / `backend/prisma/seed.ts` demo (admin/doctor/patient) — **deleted**, schema replaced.
