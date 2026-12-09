/**
 * Runtime schemas and types for the whole application.
 *
 * Single source of truth for report, finding, scoring and API shapes: Zod schemas validate
 * untrusted data (GitHub, Gemini, the browser) and the exported types are inferred from them
 * so validation and typing cannot drift apart.
 */
import { z } from 'zod';

/** The six independently scored quality dimensions. */
export const DimensionSchema = z.enum([
  'codeQuality',
  'security',
  'efficiency',
  'testing',
  'accessibility',
  'readiness',
]);
/** Dimension identifier inferred from {@link DimensionSchema}. */
export type Dimension = z.infer<typeof DimensionSchema>;

/** Finding severities, ordered here from most to least urgent. */
export const SeveritySchema = z.enum(['critical', 'high', 'medium', 'low', 'info']);
/** Severity inferred from {@link SeveritySchema}. */
export type Severity = z.infer<typeof SeveritySchema>;

/** Where a finding came from: deterministic analysis or the AI review. */
export const FindingSourceSchema = z.enum(['static', 'ai']);
/** Finding source inferred from {@link FindingSourceSchema}. */
export type FindingSource = z.infer<typeof FindingSourceSchema>;

/**
 * A single issue reported for a repository.
 *
 * `file`/`line` are nullable for repository-wide issues; evidence is capped at 200
 * characters by the analyzers' truncation helper.
 */
export const FindingSchema = z.object({
  id: z.string().min(1),
  ruleId: z.string().min(1),
  dimension: DimensionSchema,
  severity: SeveritySchema,
  title: z.string().min(1),
  file: z.string().nullable(),
  line: z.number().int().positive().nullable(),
  evidence: z.string().max(200),
  explanation: z.string().min(1),
  fixHint: z.string().min(1),
  source: FindingSourceSchema,
  fixPrompt: z.string().min(1),
});
/** Finding inferred from {@link FindingSchema}. */
export type Finding = z.infer<typeof FindingSchema>;

/**
 * Score for one dimension.
 *
 * `staticScore` and `aiScore` are nullable (AI off, or no UI for accessibility), and
 * `score` is `null` only when the dimension is not applicable. `findingCount` covers static
 * and AI findings combined.
 */
export const DimensionScoreSchema = z.object({
  dimension: DimensionSchema,
  score: z.number().min(0).max(100).nullable(),
  staticScore: z.number().min(0).max(100).nullable(),
  aiScore: z.number().min(0).max(100).nullable(),
  rationale: z.string(),
  findingCount: z.number().int().nonnegative(),
});
/** Dimension score inferred from {@link DimensionScoreSchema}. */
export type DimensionScore = z.infer<typeof DimensionScoreSchema>;

/** One row of the submission readiness checklist. */
export const ReadinessCheckSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  passed: z.boolean(),
  detail: z.string(),
});
/** Readiness check inferred from {@link ReadinessCheckSchema}. */
export type ReadinessCheck = z.infer<typeof ReadinessCheckSchema>;

/** An AI-suggested test file with its code, framework and rationale. */
export const SuggestedTestSchema = z.object({
  file: z.string().min(1),
  framework: z.string().min(1),
  testCode: z.string().min(1),
  rationale: z.string().min(1),
});
/** Suggested test inferred from {@link SuggestedTestSchema}. */
export type SuggestedTest = z.infer<typeof SuggestedTestSchema>;

/** Letter grade derived from the overall score (see `gradeFromScore`). */
export const GradeSchema = z.enum(['A', 'B', 'C', 'D', 'F']);
/** Grade inferred from {@link GradeSchema}. */
export type Grade = z.infer<typeof GradeSchema>;

/**
 * Stable repository identity embedded in a report.
 *
 * `sizeKb` is GitHub's repository size in KB and `branchCount` drives the single-branch rule.
 */
export const RepoSummarySchema = z.object({
  owner: z.string().min(1),
  name: z.string().min(1),
  branch: z.string().min(1),
  sha: z.string().min(1),
  sizeKb: z.number().nonnegative(),
  branchCount: z.number().int().nonnegative(),
  language: z.string().nullable(),
});
/** Repository summary inferred from {@link RepoSummarySchema}. */
export type RepoSummary = z.infer<typeof RepoSummarySchema>;

/**
 * Full analysis report returned by the API and rendered by the UI.
 *
 * `aiStatus` tells the client whether scores are static-only, blended, or from the fallback
 * model; `warnings` explains partial analyses (sampling, truncated trees).
 */
export const ReportSchema = z.object({
  repo: RepoSummarySchema,
  analyzedAt: z.string().min(1),
  filesAnalyzed: z.number().int().nonnegative(),
  filesSkipped: z.number().int().nonnegative(),
  overall: z.number().min(0).max(100),
  grade: GradeSchema,
  dimensions: z.array(DimensionScoreSchema),
  findings: z.array(FindingSchema),
  readiness: z.array(ReadinessCheckSchema),
  suggestedTests: z.array(SuggestedTestSchema),
  summary: z.string(),
  topFixes: z.array(z.string()),
  aiStatus: z.enum(['ok', 'fallback', 'unavailable']),
  warnings: z.array(z.string()),
});
/** Report inferred from {@link ReportSchema}. */
export type Report = z.infer<typeof ReportSchema>;

/** Request body for `POST /api/analyze`; the URL is trimmed and length limited first. */
export const AnalyzeRequestSchema = z.object({
  repoUrl: z.string().trim().min(1, 'Repository URL is required').max(500, 'URL is too long'),
});
/** Analyze request inferred from {@link AnalyzeRequestSchema}. */
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

/** AI score plus rationale for one dimension; stricter than the report-level type. */
export const GeminiDimensionScoreSchema = z.object({
  score: z.number().min(0).max(100),
  rationale: z.string().min(1),
});

/** AI finding before it is converted to a `Finding`; `file` is required and must exist. */
export const GeminiFindingSchema = z.object({
  dimension: DimensionSchema,
  severity: SeveritySchema,
  title: z.string().min(1),
  file: z.string().min(1),
  line: z.number().int().positive().nullable().optional(),
  explanation: z.string().min(1),
  fixHint: z.string().min(1),
});

/**
 * Validated shape of the Gemini review.
 *
 * The array maxima mirror the system instruction (10 findings, 3 tests, 5 fixes); they are
 * enforced here as a second line of defence against a chatty model.
 */
export const GeminiReviewResponseSchema = z.object({
  dimensionScores: z.object({
    codeQuality: GeminiDimensionScoreSchema,
    security: GeminiDimensionScoreSchema,
    efficiency: GeminiDimensionScoreSchema,
    testing: GeminiDimensionScoreSchema,
    accessibility: GeminiDimensionScoreSchema,
    readiness: GeminiDimensionScoreSchema,
  }),
  findings: z.array(GeminiFindingSchema).max(10),
  suggestedTests: z.array(SuggestedTestSchema).max(3),
  summary: z.string().min(1),
  topFixes: z.array(z.string()).max(5),
});
/** Gemini review inferred from {@link GeminiReviewResponseSchema}. */
export type GeminiReviewResponse = z.infer<typeof GeminiReviewResponseSchema>;

/** One persisted run in the browser history (stored in `localStorage`). */
export const HistoryEntrySchema = z.object({
  repo: z.string().min(1),
  sha: z.string().min(1),
  overall: z.number().min(0).max(100),
  grade: GradeSchema,
  timestamp: z.string().min(1),
});
/** History entry inferred from {@link HistoryEntrySchema}. */
export type HistoryEntry = z.infer<typeof HistoryEntrySchema>;

/** One entry of the recursive git tree; `size` is 0 for trees and when unknown. */
export interface RepoTreeEntry {
  path: string;
  size: number;
  type: 'blob' | 'tree';
}

/**
 * Repository metadata shared by every analyzer.
 *
 * `sizeKb` is GitHub's repository size in KB, `tree` is the full (possibly truncated)
 * listing, and `hasOversizedRepo` records that only a sample was analyzed.
 */
export interface RepoMeta {
  owner: string;
  name: string;
  branch: string;
  sha: string;
  sizeKb: number;
  branchCount: number;
  language: string | null;
  isPrivate: boolean;
  hasOversizedRepo: boolean;
  tree: RepoTreeEntry[];
}

/**
 * A downloaded file's content.
 *
 * `content` is clipped to `MAX_AI_FILE_CHARS` when `truncated` is true; `size` keeps the
 * original tree size for display and sorting.
 */
export interface RepoFile {
  path: string;
  content: string;
  size: number;
  truncated: boolean;
}

/** Stage identifiers emitted while an analysis is running. */
export type ProgressStep = 'fetch' | 'analyze' | 'ai' | 'score' | 'done';

/** One progress update streamed to the client during analysis. */
export interface ProgressEventPayload {
  step: ProgressStep;
  pct: number;
  message: string;
}
