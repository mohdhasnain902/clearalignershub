// src/lib/caseDisplay — /cases date + countdown formatting (FRONTEND-PROMPT §6).
//
// Bundle math (blueprint §7.2 / e2e parity notes):
//   target   = moment(start_date_time).tz('Asia/Karachi').add(parseInt(expected_time), 'hours')
//   remaining= target.diff(moment())
// Both sides of the diff are the same instant regardless of display tz, so the
// countdown is plain epoch arithmetic (tz only affects the Created column's
// displayed wall-clock).
//
// expected_time is a STRING in the DB (schema: `expected_time String?`,
// e.g. '8 hrs', '16 hrs', 'Express setup delivery: 8 hrs') — parseInt() the
// leading number exactly like the bundle. parseInt('Express…') = NaN → we
// fail-soft to 0 remaining (red) instead of the bundle's 'NaNh NaNm NaNs'
// garbage render (documented deviation, same class as backend invalid-date
// soft-fail in filters.ts dateRange).
//
// start_date_time is stored as a free-form string; bundle moment() parses it,
// Safari-safe Date.parse does NOT accept 'YYYY-MM-DD HH:mm:ss' — parseLoose
// normalizes space → 'T' before Date.parse.

const KARACHI_OFFSET_MS = 5 * 3600 * 1000 // PKT = UTC+5, no DST (blueprint §6)
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const

/** Lenient parser: 'YYYY-MM-DD HH:mm:ss' | ISO | epoch-ms string → epoch ms, or NaN. */
function parseLoose(s: string | null | undefined): number {
  if (!s) return NaN
  const raw = String(s).trim()
  if (!raw) return NaN
  const t = Date.parse(raw)
  if (!Number.isNaN(t)) return t
  // Space-separated SQL-ish datetime → ISO 'T' form, then retry.
  return Date.parse(raw.replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/, '$1T$2'))
}

/**
 * Format a timestamp as the bundle's Case Created string (Asia/Karachi):
 * `ddd, MMM DD YYYY : HH:mm:ss` — e.g. 'Tue, Oct 14 2026 : 21:33:25'
 * (moment format 'ddd, MMM DD YYYY : HH:mm:ss'; DD is zero-padded).
 * Invalid/missing input → '' (created_at is always present on list rows;
 * '' guards against a future null without inventing a fake date).
 */
export function fmtKarachi(iso: string | null | undefined): string {
  const ms = parseLoose(iso)
  if (Number.isNaN(ms)) return ''
  const d = new Date(ms + KARACHI_OFFSET_MS) // read UTC fields shifted to PKT
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${DAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${pad(d.getUTCDate())} ` +
    `${d.getUTCFullYear()} : ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
  )
}

/**
 * Date-only variant of fmtKarachi for Completed's list (user-requested 2026-10-26):
 * drop the time part; full timestamp stays on the detail page.
 * Returns `ddd, MMM DD YYYY` — e.g. 'Tue, Oct 14 2026'.
 */
export function fmtKarachiDate(iso: string | null | undefined): string {
  return fmtKarachi(iso).split(' : ')[0] // reuse fmtKarachi, truncate at ' : HH:mm:ss'
}

/**
 * Remaining time for a list row (bundle: parseInt(expected_time) hours after
 * start_date_time, clamped at 0 — expired rows pin to 0h 0m 0s, never negative).
 */
export function remainingMs(
  row: { start_date_time?: string | null; expected_time?: number | string | null },
  now: number = Date.now(),
): number {
  const start = parseLoose(row.start_date_time)
  const hours = parseInt(String(row.expected_time ?? ''), 10)
  if (Number.isNaN(start) || Number.isNaN(hours)) return 0
  return Math.max(0, start + hours * 3600_000 - now)
}

/** Bundle countdown string: `Xh Ym Zs` (unpadded integers). */
export function fmtCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return `${h}h ${m}m ${s}s`
}

/** §6 thresholds on remaining ms: <=8h red, <=16h yellow, else green. */
export function timeColorClass(ms: number): string {
  if (ms <= 288e5) return 'red-time'
  if (ms <= 576e5) return 'yellow-time'
  return 'green-time'
}
