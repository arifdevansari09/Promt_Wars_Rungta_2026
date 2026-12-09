import { describe, expect, it, vi } from 'vitest';
import { runGeminiReview, type GeminiClientLike } from '@/lib/gemini';
import type { RepoFile, RepoMeta } from '@/lib/schemas';

const META: RepoMeta = {
  owner: 'acme',
  name: 'demo',
  branch: 'main',
  sha: 'abc123',
  sizeKb: 20,
  branchCount: 1,
  language: 'TypeScript',
  isPrivate: false,
  hasOversizedRepo: false,
  tree: [{ path: 'src/index.ts', type: 'blob', size: 100 }],
};

const FILES: RepoFile[] = [
  { path: 'src/index.ts', size: 100, truncated: false, content: 'export const x = 1;' },
];

const VALID_PAYLOAD = {
  dimensionScores: {
    codeQuality: { score: 85, rationale: 'Clean' },
    security: { score: 90, rationale: 'Safe' },
    efficiency: { score: 88, rationale: 'Fast' },
    testing: { score: 70, rationale: 'Needs tests' },
    accessibility: { score: 80, rationale: 'Good' },
    readiness: { score: 90, rationale: 'Ready' },
  },
  findings: [
    {
      dimension: 'codeQuality',
      severity: 'low',
      title: 'Real finding',
      file: 'src/index.ts',
      line: 1,
      explanation: 'Demo',
      fixHint: 'Rename x',
    },
    {
      dimension: 'security',
      severity: 'high',
      title: 'Hallucinated file finding',
      file: 'src/does-not-exist.ts',
      line: 5,
      explanation: 'Fake',
      fixHint: 'None',
    },
  ],
  suggestedTests: [
    {
      file: 'src/index.ts',
      framework: 'vitest',
      testCode: 'expect(x).toBe(1);',
      rationale: 'Verify export',
    },
  ],
  summary: 'Good codebase.',
  topFixes: ['Add tests'],
};

describe('runGeminiReview', () => {
  it('filters out findings referencing nonexistent files (anti-hallucination)', async () => {
    const client: GeminiClientLike = {
      generateJson: vi.fn(async () => JSON.stringify(VALID_PAYLOAD)),
    };
    const res = await runGeminiReview(META, FILES, [], client);
    expect(res.aiStatus).toBe('ok');
    expect(res.review?.findings).toHaveLength(1);
    expect(res.review?.findings[0]?.file).toBe('src/index.ts');
  });

  it('retries with flash-lite fallback on 429 error', async () => {
    const generateJson = vi
      .fn()
      .mockRejectedValueOnce(new Error('429 RESOURCE_EXHAUSTED'))
      .mockResolvedValueOnce(JSON.stringify(VALID_PAYLOAD));

    const res = await runGeminiReview(META, FILES, [], { generateJson });
    expect(res.aiStatus).toBe('fallback');
    expect(generateJson).toHaveBeenCalledTimes(2);
    expect(generateJson.mock.calls[1]?.[0]).toBe('gemini-2.5-flash-lite');
  });

  it('falls back cleanly if JSON repair fails', async () => {
    const client: GeminiClientLike = {
      generateJson: vi.fn(async () => 'not valid json'),
    };
    const res = await runGeminiReview(META, FILES, [], client);
    expect(res.review).toBeNull();
    expect(res.aiStatus).toBe('fallback');
  });
});
