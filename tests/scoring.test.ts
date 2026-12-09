import { describe, expect, it } from 'vitest';
import {
  computeReportScores,
  computeStaticDimensionScore,
  gradeFromScore,
} from '@/lib/scoring';
import { buildFixPrompt } from '@/lib/prompts';
import { createFinding } from '@/lib/analyzers/helpers';
import type { GeminiReviewResponse } from '@/lib/schemas';

describe('scoring', () => {
  it('caps penalty per ruleId at 3 occurrences', () => {
    const findings = Array.from({ length: 5 }, (_, i) =>
      createFinding({
        repoFullName: 'acme/demo',
        ruleId: 'SEC010',
        dimension: 'security',
        severity: 'high',
        title: 'eval',
        file: 'a.ts',
        line: i + 1,
        evidence: 'eval()',
        explanation: 'bad',
        fixHint: 'fix',
      }),
    );
    // 3 * 15 = 45 penalty -> 55
    expect(computeStaticDimensionScore(findings, 'security')).toBe(55);
  });

  it('blends 60% static and 40% AI scores and renormalizes when accessibility is N/A', () => {
    const aiReview: GeminiReviewResponse = {
      dimensionScores: {
        codeQuality: { score: 80, rationale: 'Good' },
        security: { score: 90, rationale: 'Safe' },
        efficiency: { score: 85, rationale: 'Fast' },
        testing: { score: 70, rationale: 'Some tests' },
        accessibility: { score: 50, rationale: 'N/A' },
        readiness: { score: 100, rationale: 'Ready' },
      },
      findings: [],
      suggestedTests: [],
      summary: 'Solid repo.',
      topFixes: [],
    };
    const result = computeReportScores([], aiReview, false);
    const a11y = result.dimensions.find((d) => d.dimension === 'accessibility');
    expect(a11y?.score).toBeNull();
    // Static is 100 for all 5 active dimensions
    expect(result.overall).toBeGreaterThan(85);
    expect(result.grade).toBe('A');
  });

  it('assigns letter grades at exact thresholds', () => {
    expect(gradeFromScore(90)).toBe('A');
    expect(gradeFromScore(80)).toBe('B');
    expect(gradeFromScore(70)).toBe('C');
    expect(gradeFromScore(60)).toBe('D');
    expect(gradeFromScore(59)).toBe('F');
  });

  it('builds actionable fix prompts', () => {
    const prompt = buildFixPrompt({
      repo: 'acme/demo',
      title: 'Missing alt',
      ruleId: 'AX001',
      severity: 'high',
      file: 'src/app/page.tsx',
      line: 12,
      evidence: '<img src="a.png">',
      explanation: 'Screen readers need alt.',
      fixHint: 'Add alt text.',
    });
    expect(prompt).toContain('acme/demo');
    expect(prompt).toContain('src/app/page.tsx:12');
    expect(prompt).toContain('AX001');
  });
});
