// User → API JSON (snake_case parity with recon CASESPORTAL-APP §5.3).
// Count fields are SQL COUNTs at request time (DATA-MODEL §6 / recon gotcha #8).
// Scope decisions (flagged for QA parity pass):
//   - my/assign/planner/qa/post/created/sub_client counts → user-scoped
//   - in_process/pending_approval/step_filea_ready/need_more_info/need_mofication/
//     completed counts → user-involved cases with that status
//   - cases_count + cases_N_count → GLOBAL (dashboard tile math: cases_N/cases_count)
//   - notifications_admin_count / notifications_case_submission_count → unread
//     rows for this user (SPA picks by role for the header badge, FRONTEND §11)
//   - device_token: column does not exist in our schema → always null (parity key)
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma.js";

// Status constants (DATA-MODEL §2; 17 is dead, 18 completed, 19 canceled)
const S_NEED_INFO = 4;
const S_PENDING_APPROVAL = 7;
const S_NEED_MODIFICATION = 8;
const S_STEP_FILEA_READY = 11;
const S_COMPLETED = 18;
const S_CANCELED = 19;

// Cases the user is involved with (any role on the case).
const involved = (uid: number) => ({
  OR: [
    { createdBy: uid },
    { clientId: uid },
    { plannerId: uid },
    { qaId: uid },
    { postProcessingId: uid },
    { assignTo: uid },
  ],
});

export interface UserCounts {
  created_user_cases_count: number;
  assign_to_casses_count: number; // sic — load-bearing
  planner_casses_count: number; // sic
  qa_cases_count: number;
  post_processing_cases_count: number;
  my_cases_count: number;
  sub_client_cases_count: number;
  in_process_cases_count: number;
  pending_approval_cases_count: number;
  step_filea_ready_cases_count: number; // sic
  need_more_info_cases_count: number;
  need_mofication_cases_count: number; // sic
  completed_cases_count: number;
  notifications_count: number;
  notifications_admin_count: number;
  notifications_case_submission_count: number;
  cases_count: number;
  // cases_1_count … cases_19_count (17 dead → always 0)
  [k: string]: number;
}

/**
 * `scope` limits the dashboard totals to what this actor may actually see
 * (F-13: a client's tiles used to show every client's case count). Soft-
 * deleted cases are excluded from every counter.
 */
export async function computeUserCounts(
  uid: number,
  scope: Prisma.PatientCaseWhereInput = {}
): Promise<UserCounts> {
  const inv = involved(uid);
  const [
    createdUser,
    assignTo,
    planner,
    qa,
    post,
    my,
    subClient,
    inProcess,
    pendingApproval,
    stepFilea,
    needInfo,
    needMod,
    completed,
    unread,
    total,
    byStatus,
  ] = await Promise.all([
    prisma.patientCase.count({ where: { deletedAt: null, createdBy: uid } }),
    prisma.patientCase.count({ where: { deletedAt: null, assignTo: uid } }),
    prisma.patientCase.count({ where: { deletedAt: null, plannerId: uid } }),
    prisma.patientCase.count({ where: { deletedAt: null, qaId: uid } }),
    prisma.patientCase.count({ where: { deletedAt: null, postProcessingId: uid } }),
    // "my" = submitted by me OR owned by my client account
    prisma.patientCase.count({
      where: { deletedAt: null, OR: [{ createdBy: uid }, { clientId: uid }] },
    }),
    prisma.patientCase.count({ where: { deletedAt: null, subClient: { clientId: uid } } }),
    prisma.patientCase.count({
      where: { deletedAt: null, AND: [inv, { status: { notIn: [S_COMPLETED, S_CANCELED] } }] },
    }),
    prisma.patientCase.count({
      where: { deletedAt: null, AND: [inv, { status: S_PENDING_APPROVAL }] },
    }),
    prisma.patientCase.count({
      where: { deletedAt: null, AND: [inv, { status: S_STEP_FILEA_READY }] },
    }),
    prisma.patientCase.count({ where: { deletedAt: null, AND: [inv, { status: S_NEED_INFO }] } }),
    prisma.patientCase.count({
      where: { deletedAt: null, AND: [inv, { status: S_NEED_MODIFICATION }] },
    }),
    prisma.patientCase.count({ where: { deletedAt: null, AND: [inv, { status: S_COMPLETED }] } }),
    prisma.notification.count({ where: { userId: uid, isRead: 0 } }),
    prisma.patientCase.count({ where: { deletedAt: null, AND: [scope] } }),
    prisma.patientCase.groupBy({ by: ["status"], where: { deletedAt: null, AND: [scope] }, _count: true }),
  ]);

  const counts: UserCounts = {
    created_user_cases_count: createdUser,
    assign_to_casses_count: assignTo,
    planner_casses_count: planner,
    qa_cases_count: qa,
    post_processing_cases_count: post,
    my_cases_count: my,
    sub_client_cases_count: subClient,
    in_process_cases_count: inProcess,
    pending_approval_cases_count: pendingApproval,
    step_filea_ready_cases_count: stepFilea,
    need_more_info_cases_count: needInfo,
    need_mofication_cases_count: needMod,
    completed_cases_count: completed,
    notifications_count: unread,
    notifications_admin_count: unread,
    notifications_case_submission_count: unread,
    cases_count: total,
  };
  // Per-status global counters: cases_0_count … cases_19_count
  // D-4B-6: start at 0 (recon §5.10 implies cases_0…cases_16; a captured
  // payload included cases_0_count — the 17-dead claim covers statuses 1/2/17,
  // not the 0 counter). Dashboard tile math is cases_N / cases_count.
  for (let n = 0; n <= 19; n++) counts[`cases_${n}_count`] = 0;
  for (const row of byStatus) counts[`cases_${row.status}_count`] = row._count;
  return counts;
}

type UserRow = {
  id: number;
  guid: string;
  username: string;
  email: string;
  fullName: string;
  firstName: string;
  lastName: string;
  mobileNumber: string | null;
  phone: string | null;
  countryName: string | null;
  type: string | null;
  is_active: number;
  status: number;
  companyId: number | null;
  teamId: number | null;
  clientId: number | null;
  subClientId: number | null;
  is_account_owner: number;
  clinicName: string | null;
  extraCases: number;
  monthlyTargetCases: number;
  monthlyTotalCases: number;
  is8HoursEnabled: number;
  notificationType: string | null;
  profilePic: string | null;
  clientLoginUri: string | null;
  addedBy: number | null;
  createdBy: number | null;
  lastLogin: Date | null;
  emailVerifiedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

// Flat snake_case user object (§5.3). `withCounts` adds the COUNT fields.
export function userJson(u: UserRow, counts?: UserCounts) {
  const base = {
    id: u.id,
    guid: u.guid,
    type: u.type,
    is_active: u.is_active,
    status: u.status,
    company_id: u.companyId,
    team_id: u.teamId,
    client_id: u.clientId,
    sub_client_id: u.subClientId,
    is_account_owner: u.is_account_owner,
    clinic_name: u.clinicName,
    username: u.username,
    first_name: u.firstName,
    last_name: u.lastName,
    full_name: u.fullName,
    email: u.email,
    mobile_number: u.mobileNumber,
    phone: u.phone,
    country_name: u.countryName,
    extra_cases: u.extraCases,
    monthly_target_cases: u.monthlyTargetCases,
    monthly_total_cases: u.monthlyTotalCases,
    is_8_hours_enabled: u.is8HoursEnabled,
    notification_type: u.notificationType,
    profile_pic: u.profilePic,
    client_login_uri: u.clientLoginUri,
    added_by: u.addedBy,
    created_by: u.createdBy,
    last_login: iso(u.lastLogin),
    device_token: null, // parity key; no column in our schema
    email_verified_at: iso(u.emailVerifiedAt),
    deleted_at: iso(u.deletedAt),
    created_at: iso(u.createdAt),
    updated_at: iso(u.updatedAt),
  };
  return counts ? { ...base, ...counts } : base;
}
