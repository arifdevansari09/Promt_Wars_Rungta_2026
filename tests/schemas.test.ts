import { describe, expect, it } from 'vitest';
import { AnalyzeRequestSchema, ReportSchema } from '@/lib/schemas';

describe('schemas', () => {
  it('validates a valid AnalyzeRequest', () => {
    const res = AnalyzeRequestSchema.safeParse({
      repoUrl: 'https://github.com/vercel/next.js',
    });
    expect(res.success).toBe(true);
  });

  it('rejects empty AnalyzeRequest', () => {
    const res = AnalyzeRequestSchema.safeParse({ repoUrl: '   ' });
    expect(res.success).toBe(false);
  });

  it('validates a complete Report object', () => {
    const sample = {
      repo: {
        owner: 'acme',
        name: 'demo',
        branch: 'main',
        sha: 'abc1234',
        sizeKb: 120,
        branchCount: 1,
        language: 'TypeScript',
      },
      analyzedAt: new Date().toISOString(),
      filesAnalyzed: 5,
      filesSkipped: 0,
      overall: 88,
      grade: 'B',
      dimensions: [
        {
          dimension: 'security',
          score: 92,
          staticScore: 95,
          aiScore: 88,
          rationale: 'No secrets detected.',
          findingCount: 0,
        },
      ],
      findings: [],
      readiness: [
        { key: 'public', label: 'Public repository', passed: true, detail: 'Repository is public' },
      ],
      suggestedTests: [],
      summary: 'Clean project.',
      topFixes: [],
      aiStatus: 'ok',
      warnings: [],
    };
    const res = ReportSchema.safeParse(sample);
    expect(res.success).toBe(true);
  });
});
