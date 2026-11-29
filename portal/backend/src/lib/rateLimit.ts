// Login rate limiter (deviation D8): ≥5 rapid failures per identifier+IP within
// a 15-minute window → 429. In-memory Map is fine for single-node dev/prod
// (matches our deployment); swap for Redis if we ever scale horizontally.
// Successful login clears the counter for that key.

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
// F-15: a second bucket keyed on IP alone stops one client from spraying many
// usernames (the identifier+IP key alone never fills for unknown accounts).
const MAX_IP_FAILURES = 30;

interface Entry {
  failures: number;
  windowStart: number;
}

const buckets = new Map<string, Entry>();

function key(identifier: string, ip: string) {
  return `${identifier.toLowerCase()}|${ip}`;
}

function ipKey(ip: string) {
  return `ip|${ip}`;
}

function active(k: string): Entry | undefined {
  const e = buckets.get(k);
  if (!e) return undefined;
  if (Date.now() - e.windowStart > WINDOW_MS) {
    buckets.delete(k);
    return undefined;
  }
  return e;
}

function bump(k: string) {
  const now = Date.now();
  const e = active(k);
  if (!e) {
    buckets.set(k, { failures: 1, windowStart: now });
    return;
  }
  e.failures += 1;
}

export function isLoginBlocked(identifier: string, ip: string): boolean {
  const pair = active(key(identifier, ip));
  if (pair && pair.failures >= MAX_FAILURES) return true;
  const byIp = active(ipKey(ip));
  return !!byIp && byIp.failures >= MAX_IP_FAILURES;
}

export function recordLoginFailure(identifier: string, ip: string) {
  bump(key(identifier, ip));
  bump(ipKey(ip));
}

// Only the successful identifier+IP pair is cleared — the IP bucket keeps its
// window so an attacker cannot reset it by logging into their own account.
export function clearLoginFailures(identifier: string, ip: string) {
  buckets.delete(key(identifier, ip));
}

// Test helper — wipe all state between test cases.
export function resetLoginRateLimiter() {
  buckets.clear();
}
