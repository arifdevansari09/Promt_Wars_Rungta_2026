import type {
  Dimension,
  DimensionScore,
  Finding,
  GeminiReviewResponse,
  Grade,
  Severity,
} from './schemas';

const ALL_DIMENSIONS: Dimension[] = [
  'codeQuality',
  'security',
  'efficiency',
  'testing',
  'accessibility',
  'readiness',
];

const SEVERITY_PENALTY: Record<Severity, number> = {
  critical: 25,
  high: 15,
  medium: 7,
  low: 3,
  info: 0,
};

const SEVERITY_ORDER: Record<Severity, number> = {
  critical: 5,
  high: 4,
  medium: 3,
  low: 2,
  info: 1,
};

const DIMENSION_WEIGHTS: Record<Dimension, number> = {
  codeQuality: 20,
  security: 25,
  efficiency: 15,
  testing: 20,
  accessibility: 10,
  readiness: 10,
};

export function computeStaticDimensionScore(findings: Finding[], dimension: Dimension): number {
  const dimFindings = findings.filter((f) => f.dimension === dimension && f.source === 'static');
  const ruleCounts = new Map<string, number>();
  let totalPenalty = 0;

  for (const finding of dimFindings) {
    const count = ruleCounts.get(finding.ruleId) ?? 0;
    if (count >= 3) continue;
    ruleCounts.set(finding.ruleId, count + 1);
    totalPenalty += SEVERITY_PENALTY[finding.severity];
  }

  return Math.max(0, 100 - totalPenalty);
}

export function gradeFromScore(score: number): Grade {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
}

export function sortFindings(findings: Finding[]): Finding[] {
  return [...findings].sort((a, b) => {
    const sevDiff = SEVERITY_ORDER[b.severity] - SEVERITY_ORDER[a.severity];
    if (sevDiff !== 0) return sevDiff;
    return a.dimension.localeCompare(b.dimension);
  });
}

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
    const score =
      aiScore !== null ? Math.round(0.6 * staticScore + 0.4 * aiScore) : staticScore;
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
