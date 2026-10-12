// Login rate limiter (deviation D8): ≥5 rapid failures per identifier+IP within
// a 15-minute window → 429. In-memory Map is fine for single-node dev/prod
// (matches our deployment); swap for Redis if we ever scale horizontally.
// Successful login clears the counter for that key.

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

interface Entry {
  failures: number;
  windowStart: number;
}

const buckets = new Map<string, Entry>();

function key(identifier: string, ip: string) {
  return `${identifier.toLowerCase()}|${ip}`;
}

export function isLoginBlocked(identifier: string, ip: string): boolean {
  const e = buckets.get(key(identifier, ip));
  if (!e) return false;
  if (Date.now() - e.windowStart > WINDOW_MS) {
    buckets.delete(key(identifier, ip));
    return false;
  }
  return e.failures >= MAX_FAILURES;
}

export function recordLoginFailure(identifier: string, ip: string) {
  const k = key(identifier, ip);
  const now = Date.now();
  const e = buckets.get(k);
  if (!e || now - e.windowStart > WINDOW_MS) {
    buckets.set(k, { failures: 1, windowStart: now });
    return;
  }
  e.failures += 1;
}

export function clearLoginFailures(identifier: string, ip: string) {
  buckets.delete(key(identifier, ip));
}

// Test helper — wipe all state between test cases.
export function resetLoginRateLimiter() {
  buckets.clear();
}
