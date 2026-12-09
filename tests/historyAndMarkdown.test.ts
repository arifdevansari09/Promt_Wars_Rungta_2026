import { beforeEach, describe, expect, it } from 'vitest';
import { getPreviousScore, readHistory, saveHistory } from '@/lib/history';
import { reportToMarkdown } from '@/lib/markdown';
import type { Report } from '@/lib/schemas';

const SAMPLE_REPORT: Report = {
  repo: {
    owner: 'acme',
    name: 'demo',
    branch: 'main',
    sha: 'abc1234567',
    sizeKb: 42,
    branchCount: 1,
    language: 'TypeScript',
  },
  analyzedAt: '2026-12-09T10:00:00.000Z',
  filesAnalyzed: 5,
  filesSkipped: 0,
  overall: 85,
  grade: 'B',
  dimensions: [
    {
      dimension: 'security',
      score: 90,
      staticScore: 90,
      aiScore: 90,
      rationale: 'No secrets detected.',
      findingCount: 0,
    },
  ],
  findings: [],
  readiness: [
    { key: 'public', label: 'Public repository', passed: true, detail: 'Public' },
  ],
  suggestedTests: [],
  summary: 'Clean repository.',
  topFixes: ['Add more unit tests'],
  aiStatus: 'ok',
  warnings: [],
};

describe('history and markdown', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('stores up to 5 history entries and computes previous score', () => {
    saveHistory(SAMPLE_REPORT);
    const second = { ...SAMPLE_REPORT, analyzedAt: '2026-12-09T11:00:00.000Z', overall: 92 };
    const list = saveHistory(second);
    expect(list).toHaveLength(2);
    expect(readHistory()).toHaveLength(2);
    expect(getPreviousScore(list, 'acme/demo', second.analyzedAt)).toBe(85);
  });

  it('preserves repeated analyses of the same repository', () => {
    saveHistory(SAMPLE_REPORT);
    const reanalyzed = { ...SAMPLE_REPORT, analyzedAt: '2026-12-09T12:00:00.000Z', overall: 88 };
    const list = saveHistory(reanalyzed);

    expect(list).toHaveLength(2);
    expect(list[0]?.overall).toBe(88);
  });

  it('exports report to Markdown', () => {
    const md = reportToMarkdown(SAMPLE_REPORT);
    expect(md).toContain('# PreFlight AI Report: acme/demo');
    expect(md).toContain('85/100 (Grade B)');
    expect(md).toContain('[x] Public repository');
  });
});
