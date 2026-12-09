/**
 * Per-client sliding-window rate limiting.
 *
 * Tracks request timestamps per key (normally the client IP) in memory and rejects calls
 * that exceed the budget inside the window. Process-local, like the report cache: it limits
 * abuse of a single instance, not a global quota.
 */

/** Default budget per window. */
const DEFAULT_MAX_REQUESTS = 6;
/** Default window: 10 minutes, tuned so a full demo run or two is comfortable. */
const DEFAULT_WINDOW_MS = 10 * 60 * 1000;

/** Decision for one rate-limit check, including how long to wait when rejected. */
export interface RateLimitResult {
  allowed: boolean;
  retryAfterSec: number;
}

/**
 * Sliding-window limiter keyed by client identifier.
 *
 * Timestamps older than the window are pruned on every check, so memory per key is bounded
 * by the request budget rather than by traffic volume.
 */
export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  /**
   * @param maxRequests Allowed requests per window.
   * @param windowMs Window length in milliseconds.
   */
  constructor(maxRequests = DEFAULT_MAX_REQUESTS, windowMs = DEFAULT_WINDOW_MS) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  /**
   * Records or rejects one request for `key`.
   *
   * On rejection the pruned timestamp list is written back (no new timestamp is added), so a
   * blocked caller cannot extend its own penalty. `retryAfterSec` is when the oldest hit
   * leaves the window, rounded up and floored at 1 second.
   *
   * @param key Client identifier, typically the IP address.
   * @param now Current timestamp, injectable for tests.
   * @returns Whether the request is allowed and, if not, seconds until retry.
   */
  check(key: string, now = Date.now()): RateLimitResult {
    const cutoff = now - this.windowMs;
    const recent = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff);

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
      this.hits.set(key, recent);
      return { allowed: false, retryAfterSec };
    }

    recent.push(now);
    this.hits.set(key, recent);
    return { allowed: true, retryAfterSec: 0 };
  }

  /** Drops all recorded timestamps, e.g. between tests or on redeploy. */
  clear(): void {
    this.hits.clear();
  }
}

/** Process-wide limiter instance used by the analyze route. */
export const ipRateLimiter = new SlidingWindowRateLimiter();
