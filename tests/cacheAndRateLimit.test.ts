import { describe, expect, it } from 'vitest';
import { ReportCache } from '@/lib/cache';
import { SlidingWindowRateLimiter } from '@/lib/rateLimit';
import type { Report } from '@/lib/schemas';

const SAMPLE_REPORT: Report = {
  repo: {
    owner: 'acme',
    name: 'demo',
    branch: 'main',
    sha: 'abc',
    sizeKb: 10,
    branchCount: 1,
    language: 'TypeScript',
  },
  analyzedAt: '2026-12-09T00:00:00.000Z',
  filesAnalyzed: 1,
  filesSkipped: 0,
  overall: 95,
  grade: 'A',
  dimensions: [],
  findings: [],
  readiness: [],
  suggestedTests: [],
  summary: 'Ok',
  topFixes: [],
  aiStatus: 'ok',
  warnings: [],
};

describe('ReportCache', () => {
  it('expires entries after TTL and evicts LRU', () => {
    const cache = new ReportCache(2, 1000);
    cache.set('k1', SAMPLE_REPORT, 0);
    cache.set('k2', SAMPLE_REPORT, 10);
    expect(cache.get('k1', 500)).not.toBeNull();
    cache.set('k3', SAMPLE_REPORT, 600);
    // k2 is now least recently used and should be evicted
    expect(cache.get('k2', 600)).toBeNull();
    expect(cache.get('k1', 1600)).toBeNull();
  });
});

describe('SlidingWindowRateLimiter', () => {
  it('blocks requests past limit and resets after window', () => {
    const limiter = new SlidingWindowRateLimiter(2, 1000);
    expect(limiter.check('1.2.3.4', 0).allowed).toBe(true);
    expect(limiter.check('1.2.3.4', 100).allowed).toBe(true);
    const blocked = limiter.check('1.2.3.4', 200);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBe(1);
    expect(limiter.check('1.2.3.4', 1100).allowed).toBe(true);
  });
});
