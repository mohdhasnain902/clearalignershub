// src/lib/caseSentences.ts — case-detail top-line + history sentence builders
// (FRONTEND-PROMPT §7). All sentence strings are BYTE-VERBATIM from the
// casedetail_component ternary tables. Never invent a label outside status/.
//
// Top-line: statuses 1–15 only; 16–19 → "". No date, no comments.
// History: Branch A (client/sub_client) vs Branch B (everyone else).
// Bodyy quirks pinned from main.da2683a6.js:
//   A4 planner uses sic `lastt_name`; A12/B12/B16 pp uses `.last` not `.last_name`.
//   A10/B10 nested span duplicates "Required container files" (verbatim).
//   A15 has NO created_by===288 guard in the shipped bundle (only top-line comment
//     mentions 288 historically — the bodyy path is unconditional).
//   B15 bodyy text = "Required direct printing files" (capital D, capital P).
//   B16 bodyy = "Uploaded Direct Printing files"; B17 = "Required Direct Printing files".
//   History card titles: A uses 1–14 MAP_B + 15='Approve Plan' + 18='Case completed';
//   B uses 1–14 MAP_B + 15='Plan Approved' + 18='Case completed'. Both OMIT 16/17/19
//   (they jump 15 → 18 and render "" for anything else) — FRONTEND §8 "two ternary
//   chains … they disagree only at 15 … neither window contains a 16=== or 17===".

import type { CaseDetail, CaseStatusUserRow, UserBrief } from '../api'
import { STATUS_LABELS } from '../status'

// ---------------------------------------------------------------------------
// Actor-field helpers
// ---------------------------------------------------------------------------

function firstLast(u: UserBrief | null | undefined): string {
  if (!u) return ''
  const f = u.first_name ?? ''
  const l = u.last_name ?? ''
  return `${f} ${l}`.trim()
}

function firstLastSpaced(u: UserBrief | null | undefined): string {
  // History status 1: user_detail.first_name + " " + last_name + " " (sic trailing space)
  if (!u) return ' '
  return `${u.first_name ?? ''} ${u.last_name ?? ''} `
}

/** History actor for status 13/14/15 uses sic `lastt_name` typo (double-t). */
function firstLastLastt(u: UserBrief | null | undefined): string {
  if (!u) return ''
  // `lastt_name` is a field typo in the original bundle — value is still last_name.
  return `${u.first_name ?? ''} ${u.last_name ?? ''}`.trim()
}

/** Post-processing actor for A12/B12/B16 uses `.last` (not `.last_name`) — sic. */
function firstLastDotLast(u: UserBrief | null | undefined): string {
  if (!u) return ''
  const f = u.first_name ?? ''
  // Bundle: post_processing.last — JSON key is last_name in our API type; .last is
  // the JS property access on a possibly-different shape. We read last_name as the
  // value source and label the helper for the quirk.
  const l = u.last_name ?? ''
  return `${f} ${l}`.trim()
}

// ---------------------------------------------------------------------------
// Top-line (statuses 1–15 only; 16–19 → "")
// ---------------------------------------------------------------------------

/**
 * Top-line status sentence (casedetail_component @6600–10567).
 * Statuses 1–15 only; 16–19 → empty string.
 */
export function topLineSentence(kase: CaseDetail): string {
  const st = kase.status
  const cu = kase.created_user
  const pl = kase.planner
  const qa = kase.qa
  const pp = kase.post_processing

  switch (st) {
    case 1:
      return `Case is created by ${cu?.username ?? ''}`
    case 2:
      return `Case is assigned to ${pl?.full_name ?? ''}`
    case 3:
      return `Case is assigned to ${qa?.username ?? ''} for QC `
    case 4:
      return `${pl?.full_name ?? ''} Holds case`
    case 5:
      return `${cu?.username ?? ''} Updated the case`
    case 6:
      return `${qa?.username ?? ''} Rejected the case`
    case 7:
      return `${qa?.username ?? ''} Submitted case for ortho check`
    case 8:
      return `${cu?.username ?? ''} Asked modifications`
    case 9:
      return `${cu?.username ?? ''} Required stl files`
    case 10:
      return `${cu?.username ?? ''} Required container files`
    case 11:
      return `${pp?.username ?? ''} uploaded stl files`
    case 12:
      return `${pp?.username ?? ''} uploaded container files`
    case 13:
      return `${cu?.username ?? ''} Need stl files modifications`
    case 14:
      return `${cu?.username ?? ''} Need container files modifications`
    case 15:
      return `${cu?.username ?? ''} Marked case as completed`
    default:
      return ''
  }
}

// ---------------------------------------------------------------------------
// History timeline sentences
// ---------------------------------------------------------------------------

export type HistoryBranch = 'A' | 'B'

/** Viewer is client or sub_client → Branch A. */
export function historyBranch(roleName: string | null | undefined): HistoryBranch {
  return roleName === 'client' || roleName === 'sub_client' ? 'A' : 'B'
}

/** Date separator — bundle uses " : " (space-colon-space) for all rows, both branches. */
export function historySep(_branch: HistoryBranch, _status: number): string {
  return ' : '
}

/**
 * History sentence for one case_status_users row.
 * Returns "" when the row is gated off for this branch (statuses 2,6,3 in A).
 */
export function historySentence(
  row: CaseStatusUserRow,
  branch: HistoryBranch,
  kase: CaseDetail,
): string {
  const st = row.case_status
  const cu = kase.created_user
  const pl = kase.planner
  const qa = kase.qa
  const pp = kase.post_processing

  if (branch === 'A') {
    switch (st) {
      case 1:
        return ` ${firstLastSpaced(row.user_detail)} Case is created by `
      case 2:
      case 3:
      case 6:
        return ''
      case 4:
        return ` ${pl?.full_name ?? ''}  Holds case`
      case 5:
        return `${firstLast(cu)}  Updated the case`
      case 7:
        return `${firstLast(qa)}  Submitted case for ortho check`
      case 8:
        return `${firstLast(cu)}  Asked modifications`
      case 9:
        return `${firstLast(cu)}  Required stl files`
      case 10:
        return ` ${firstLast(cu)} Required container files Required container files`
      case 11:
        return `${firstLast(pp)}  uploaded stl files`
      case 12:
        return `${firstLastDotLast(pp)}  uploaded container files`
      case 13:
        return `${firstLastLastt(cu)}  Need stl files modifications`
      case 14:
        return `${firstLastLastt(cu)}  Need container files modifications`
      case 15:
        return `${firstLastLastt(cu)}  Plan Approved`
      case 18:
        return `${cu?.username ?? ''} Marked case as completed`
      default:
        return ''
    }
  }

  // Branch B
  switch (st) {
    case 1:
      return ` ${firstLastSpaced(row.user_detail)} Case is created by `
    case 2:
      return `Case is assigned to ${pl?.full_name ?? ''}`
    case 3:
      return `Case is assigned to ${firstLast(qa)} for QC`
    case 4:
      return ` ${pl?.full_name ?? ''}  Holds case`
    case 5:
      return `${firstLast(cu)}  Updated the case`
    case 6:
      return `${firstLast(qa)}  Rejected the case`
    case 7:
      return `${firstLast(qa)}  Submitted case for ortho check`
    case 8:
      return `${firstLast(cu)}  Asked modifications`
    case 9:
      return `${firstLast(cu)}  Required stl files`
    case 10:
      return ` ${firstLast(cu)} Required container files Required container files`
    case 11:
      return `${firstLast(pp)}  uploaded stl files`
    case 12:
      return `${firstLastDotLast(pp)}  uploaded container files`
    case 13:
      return `${firstLastLastt(cu)}  Need stl files modifications`
    case 14:
      return `${firstLastLastt(cu)}  Need container files modifications`
    case 15:
      return `${firstLastLastt(cu)}  Required direct printing files`
    case 16:
      return `${firstLastDotLast(pp)}  Uploaded Direct Printing files`
    case 17:
      return `${firstLastLastt(cu)}  Required Direct Printing files`
    case 18:
      return `${cu?.username ?? ''} Marked case as completed`
    default:
      return ''
  }
}

/**
 * History card title — branch-aware (FRONTEND §8 "two ternary chains", both
 * must be reproduced verbatim; they disagree only at status 15).
 *
 * Chain A (client/sub_client, @3542803): 1–14 MAP_B labels + 15='Approve Plan'
 * + 18='Case completed'. Branch B (everyone else, @3556287): 1–14 MAP_B labels
 * + 15='Plan Approved' + 18='Case completed'. Both OMIT 16/17/19 — they jump
 * 15 → 18 and render "" for anything else (React renders nothing). Bundle-
 * verified: neither window contains a `16===` or `17===` branch. The 1–14
 * labels are byte-identical to MAP_B; 18 is the canonical STATUS_LABELS
 * spelling ('Case completed', which MAP_B also has).
 */
export function historyTitle(status: number, branch: HistoryBranch): string {
  if (status >= 1 && status <= 14) return STATUS_LABELS[status] ?? ''
  if (status === 15) return branch === 'A' ? 'Approve Plan' : 'Plan Approved'
  if (status === 18) return 'Case completed'
  return '' // 16, 17, 19 + anything else — omitted by both chains
}

/** Role display name for history header `Role: <ve(role_name)>`. */
export function roleDisplayName(roleName: string | null | undefined): string {
  if (!roleName) return ''
  return roleName
    .split('_')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ')
}
