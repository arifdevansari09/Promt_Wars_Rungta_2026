import { z } from 'zod';

export const DimensionSchema = z.enum([
  'codeQuality',
  'security',
  'efficiency',
  'testing',
  'accessibility',
  'readiness',
]);
export type Dimension = z.infer<typeof DimensionSchema>;

export const SeveritySchema = z.enum(['critical', 'high', 'medium', 'low', 'info']);
export type Severity = z.infer<typeof SeveritySchema>;

export const FindingSourceSchema = z.enum(['static', 'ai']);
export type FindingSource = z.infer<typeof FindingSourceSchema>;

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
export type Finding = z.infer<typeof FindingSchema>;

export const DimensionScoreSchema = z.object({
  dimension: DimensionSchema,
  score: z.number().min(0).max(100).nullable(),
  staticScore: z.number().min(0).max(100).nullable(),
  aiScore: z.number().min(0).max(100).nullable(),
  rationale: z.string(),
  findingCount: z.number().int().nonnegative(),
});
export type DimensionScore = z.infer<typeof DimensionScoreSchema>;

export const ReadinessCheckSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  passed: z.boolean(),
  detail: z.string(),
});
export type ReadinessCheck = z.infer<typeof ReadinessCheckSchema>;

export const SuggestedTestSchema = z.object({
  file: z.string().min(1),
  framework: z.string().min(1),
  testCode: z.string().min(1),
  rationale: z.string().min(1),
});
export type SuggestedTest = z.infer<typeof SuggestedTestSchema>;

export const GradeSchema = z.enum(['A', 'B', 'C', 'D', 'F']);
export type Grade = z.infer<typeof GradeSchema>;

export const RepoSummarySchema = z.object({
  owner: z.string().min(1),
  name: z.string().min(1),
  branch: z.string().min(1),
  sha: z.string().min(1),
  sizeKb: z.number().nonnegative(),
  branchCount: z.number().int().nonnegative(),
  language: z.string().nullable(),
});
export type RepoSummary = z.infer<typeof RepoSummarySchema>;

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
export type Report = z.infer<typeof ReportSchema>;

export const AnalyzeRequestSchema = z.object({
  repoUrl: z.string().trim().min(1, 'Repository URL is required').max(500, 'URL is too long'),
});
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

export const GeminiDimensionScoreSchema = z.object({
  score: z.number().min(0).max(100),
  rationale: z.string().min(1),
});

export const GeminiFindingSchema = z.object({
  dimension: DimensionSchema,
  severity: SeveritySchema,
  title: z.string().min(1),
  file: z.string().min(1),
  line: z.number().int().positive().nullable().optional(),
  explanation: z.string().min(1),
  fixHint: z.string().min(1),
});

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
export type GeminiReviewResponse = z.infer<typeof GeminiReviewResponseSchema>;

export const HistoryEntrySchema = z.object({
  repo: z.string().min(1),
  sha: z.string().min(1),
  overall: z.number().min(0).max(100),
  grade: GradeSchema,
  timestamp: z.string().min(1),
});
export type HistoryEntry = z.infer<typeof HistoryEntrySchema>;

export interface RepoTreeEntry {
  path: string;
  size: number;
  type: 'blob' | 'tree';
}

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

export interface RepoFile {
  path: string;
  content: string;
  size: number;
  truncated: boolean;
}

export type ProgressStep = 'fetch' | 'analyze' | 'ai' | 'score' | 'done';

export interface ProgressEventPayload {
  step: ProgressStep;
  pct: number;
  message: string;
}
