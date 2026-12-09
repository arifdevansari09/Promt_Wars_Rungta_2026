/**
 * Deterministic scoring engine.
 *
 * Converts findings into per-dimension scores, blends them with AI scores when available,
 * and aggregates a weighted overall score and letter grade. Pure functions; the same input
 * always produces the same score.
 */
import type {
  Dimension,
  DimensionScore,
  Finding,
  GeminiReviewResponse,
  Grade,
  Severity,
} from './schemas';

/** Fixed dimension order used in reports and tables. */
const ALL_DIMENSIONS: Dimension[] = [
  'codeQuality',
  'security',
  'efficiency',
  'testing',
  'accessibility',
  'readiness',
];

/**
 * Points deducted per finding by severity.
 *
 * Values are chosen so one critical issue (25) is visible but not fatal, while a handful of
 * high findings meaningfully drags a dimension down. `info` is purely advisory at 0.
 */
const SEVERITY_PENALTY: Record<Severity, number> = {
  critical: 25,
  high: 15,
  medium: 7,
  low: 3,
  info: 0,
};

/** Sort rank for severities; higher sorts first in the UI. */
const SEVERITY_ORDER: Record<Severity, number> = {
  critical: 5,
  high: 4,
  medium: 3,
  low: 2,
  info: 1,
};

/**
 * Weight of each dimension in the overall score (sums to 100).
 *
 * Weights express each dimension's share of submission quality; security carries the most,
 * and accessibility the least because it only applies when a UI exists.
 */
const DIMENSION_WEIGHTS: Record<Dimension, number> = {
  codeQuality: 20,
  security: 25,
  efficiency: 15,
  testing: 20,
  accessibility: 10,
  readiness: 10,
};

/**
 * Computes the static score for one dimension by subtracting severity penalties from 100.
 *
 * At most three findings with the same `ruleId` are counted, so a single noisy rule cannot
 * zero a dimension. Only `source: 'static'` findings participate; AI findings score
 * separately.
 *
 * @param findings All findings for the report.
 * @param dimension Dimension to score.
 * @returns Integer score in [0, 100].
 */
export function computeStaticDimensionScore(findings: Finding[], dimension: Dimension): number {
  const dimFindings = findings.filter((f) => f.dimension === dimension && f.source === 'static');
  const ruleCounts = new Map<string, number>();
  let totalPenalty = 0;

  for (const finding of dimFindings) {
    const count = ruleCounts.get(finding.ruleId) ?? 0;
    // Cap repeated hits of one rule at 3 so a single pattern cannot dominate the score.
    if (count >= 3) continue;
    ruleCounts.set(finding.ruleId, count + 1);
    totalPenalty += SEVERITY_PENALTY[finding.severity];
  }

  return Math.max(0, 100 - totalPenalty);
}

/**
 * Maps an overall score to a letter grade using even 10-point bands from 60 upward.
 *
 * @param score Overall score in [0, 100].
 * @returns `A` >= 90, `B` >= 80, `C` >= 70, `D` >= 60, otherwise `F`.
 */
export function gradeFromScore(score: number): Grade {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
}

/**
 * Returns a copy of the findings sorted by severity (highest first), then dimension name.
 *
 * The input array is not mutated; the backend and UI can share one array safely.
 *
 * @param findings Findings to sort.
 * @returns New sorted array.
 */
export function sortFindings(findings: Finding[]): Finding[] {
  return [...findings].sort((a, b) => {
    const sevDiff = SEVERITY_ORDER[b.severity] - SEVERITY_ORDER[a.severity];
    if (sevDiff !== 0) return sevDiff;
    return a.dimension.localeCompare(b.dimension);
  });
}

/**
 * Builds all dimension scores plus the weighted overall score and grade.
 *
 * Each dimension uses the blend below when an AI score exists and the static score
 * otherwise. Accessibility returns a `null` score (excluded from the weighted average) when
 * `accessibilityApplicable` is false, so a repo without UI is not penalised.
 *
 * @param allFindings Static and AI findings for the report.
 * @param aiReview Validated AI review, or `null` for static-only analysis.
 * @param accessibilityApplicable Whether the repository contains UI files.
 * @returns Per-dimension scores, overall score and grade.
 */
export function computeReportScores(
  allFindings: Finding[],
  aiReview: GeminiReviewResponse | null,
  accessibilityApplicable: boolean,
): {
  dimensions: DimensionScore[];
  overall: number;
  grade: Grade;
} {
  const dimensions: DimensionScore[] = ALL_DIMENSIONS.map((dimension) => {
    if (dimension === 'accessibility' && !accessibilityApplicable) {
      return {
        dimension,
        score: null,
        staticScore: null,
        aiScore: null,
        rationale: 'Not applicable — no UI files found in repository.',
        findingCount: 0,
      };
    }

    const staticScore = computeStaticDimensionScore(allFindings, dimension);
    const aiDim = aiReview?.dimensionScores[dimension] ?? null;
    const aiScore = aiDim ? Math.round(aiDim.score) : null;
    // Blend: deterministic analysis is the anchor (60%), AI judgement refines it (40%).
    const score = aiScore !== null ? Math.round(0.6 * staticScore + 0.4 * aiScore) : staticScore;
    const findingCount = allFindings.filter((f) => f.dimension === dimension).length;

    return {
      dimension,
      score,
      staticScore,
      aiScore,
      rationale: aiDim?.rationale ?? 'Scored from deterministic static analysis.',
      findingCount,
    };
  });

  let weightedSum = 0;
  let totalWeight = 0;

  // Renormalise over scored dimensions so a null score (e.g. no UI) never drags the average down.
  for (const dim of dimensions) {
    if (dim.score === null) continue;
    const weight = DIMENSION_WEIGHTS[dim.dimension];
    weightedSum += dim.score * weight;
    totalWeight += weight;
  }

  const overall = totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;
  return {
    dimensions,
    overall,
    grade: gradeFromScore(overall),
  };
}
