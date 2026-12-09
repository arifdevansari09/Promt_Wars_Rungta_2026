/**
 * In-memory report cache.
 *
 * Bounded TTL + LRU store keyed by repository identity so repeat analyses of the same commit
 * are served instantly. Process-local only: it is not shared across serverless instances and
 * entries are lost on restart.
 */
import type { Report } from './schemas';

/** Shape of one cached report together with its absolute expiry timestamp. */
interface CacheEntry {
  report: Report;
  expiresAt: number;
}

/** Upper bound on cached reports; keeps memory flat in a long-lived server process. */
const DEFAULT_MAX_ENTRIES = 50;
/** Entries live for 15 minutes, long enough to cover a demo session. */
const DEFAULT_TTL_MS = 15 * 60 * 1000;

/**
 * Fixed-capacity report cache with per-entry TTL and LRU eviction.
 *
 * Relies on `Map` insertion order for recency: the first key is always the least recently
 * used entry.
 */
export class ReportCache {
  private readonly store = new Map<string, CacheEntry>();
  private readonly maxEntries: number;
  private readonly ttlMs: number;

  /**
   * @param maxEntries Maximum number of retained reports before eviction.
   * @param ttlMs Time-to-live per entry in milliseconds.
   */
  constructor(maxEntries = DEFAULT_MAX_ENTRIES, ttlMs = DEFAULT_TTL_MS) {
    this.maxEntries = maxEntries;
    this.ttlMs = ttlMs;
  }

  /**
   * Looks up a report and marks it as most recently used.
   *
   * Expired entries are deleted lazily on access and reported as a miss.
   *
   * @param key Cache key, normally derived from the repository and commit sha.
   * @param now Current timestamp, injectable for tests.
   * @returns The cached report, or `null` on miss or expiry.
   */
  get(key: string, now = Date.now()): Report | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (now > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    // Refresh LRU order
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.report;
  }

  /**
   * Stores a report and refreshes its TTL from `now`.
   *
   * Overwriting an existing key does not consume capacity; otherwise the least recently
   * used entry is evicted once the cache is full.
   *
   * @param key Cache key, normally derived from the repository and commit sha.
   * @param report Report to cache.
   * @param now Current timestamp, injectable for tests.
   */
  set(key: string, report: Report, now = Date.now()): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      // Map preserves insertion order, so the first key is the least recently used.
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, { report, expiresAt: now + this.ttlMs });
  }

  /** Drops every cached report. */
  clear(): void {
    this.store.clear();
  }
}

/** Process-wide cache instance shared by all analysis requests. */
export const reportCache = new ReportCache();
