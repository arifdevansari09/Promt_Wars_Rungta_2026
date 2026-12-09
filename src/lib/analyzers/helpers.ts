/**
 * Shared helpers for the static analyzers.
 *
 * Centralises evidence formatting, secret masking, line-number lookup and finding
 * construction so every analyzer emits consistently shaped, schema-valid findings.
 */
import { buildFixPrompt } from '../prompts';
import type { Dimension, Finding, Severity } from '../schemas';

/**
 * Masks a detected secret for safe display in reports.
 *
 * Keeps only the first four characters so the credential type stays recognizable while the
 * remainder can never be reused. Strings of four characters or fewer are fully masked.
 *
 * @param raw Secret text as matched in the source file.
 * @returns Masked representation such as `AKIA****`.
 */
export function maskSecret(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length <= 4) return '****';
  return `${trimmed.slice(0, 4)}****`;
}

/**
 * Normalises evidence to a single line capped at 200 characters.
 *
 * The 200-character cap matches `FindingSchema.evidence`; the ellipsis keeps the result at
 * exactly 200 characters, never 201.
 *
 * @param text Raw matched snippet, possibly multi-line or indented.
 * @returns Whitespace-collapsed, trimmed snippet.
 */
export function truncateEvidence(text: string): string {
  const singleLine = text.replace(/\s+/g, ' ').trim();
  return singleLine.length > 200 ? `${singleLine.slice(0, 197)}...` : singleLine;
}

/**
 * Converts a match offset inside file content to a 1-based line number.
 *
 * Scans characters serially rather than splitting the file, so it stays O(index) and is
 * cheap for analyzers that already have the offset.
 *
 * @param content Full text of the file being analyzed.
 * @param index Zero-based character offset of the match.
 * @returns Line number starting at 1; offsets `<= 0` map to line 1.
 */
export function getLineNumber(content: string, index: number): number {
  if (index <= 0) return 1;
  let line = 1;
  for (let i = 0; i < index && i < content.length; i += 1) {
    if (content[i] === '\n') line += 1;
  }
  return line;
}

/**
 * Heuristically detects test files across the common JS and Python conventions
 * (`*.test.*`, `*.spec.*`, `tests/`, `__tests__/`, `test_*.py`).
 *
 * Matching is case-insensitive and deliberately filename based; it does not inspect content.
 *
 * @param filePath Path relative to the repository root.
 * @returns `true` when the path looks like a test file.
 */
export function isTestFilePath(filePath: string): boolean {
  const lower = filePath.toLowerCase();
  return (
    lower.includes('.test.') ||
    lower.includes('.spec.') ||
    lower.startsWith('tests/') ||
    lower.includes('/tests/') ||
    lower.includes('/__tests__/') ||
    /test_[^/]+\.py$/.test(lower)
  );
}

/** Input for {@link createFinding}: a rule hit before it is normalised into a `Finding`. */
export interface CreateFindingArgs {
  repoFullName: string;
  ruleId: string;
  dimension: Dimension;
  severity: Severity;
  title: string;
  file: string | null;
  line: number | null;
  evidence: string;
  explanation: string;
  fixHint: string;
  source?: 'static' | 'ai';
}

/**
 * Builds a schema-valid `Finding` from a raw rule hit.
 *
 * Evidence is truncated, the `fixPrompt` is generated from the same data, and the id is
 * deterministic (`ruleId:file:line`, with `repo`/`0` standing in for missing location) so
 * deduplication and stable rendering work without a counter.
 *
 * @param args Rule hit details; `source` defaults to `'static'`.
 * @returns Finding ready to be scored and rendered.
 */
export function createFinding(args: CreateFindingArgs): Finding {
  const cleanEvidence = truncateEvidence(args.evidence);
  const id = `${args.ruleId}:${args.file ?? 'repo'}:${args.line ?? 0}`;
  return {
    id,
    ruleId: args.ruleId,
    dimension: args.dimension,
    severity: args.severity,
    title: args.title,
    file: args.file,
    line: args.line,
    evidence: cleanEvidence,
    explanation: args.explanation,
    fixHint: args.fixHint,
    source: args.source ?? 'static',
    fixPrompt: buildFixPrompt({
      repo: args.repoFullName,
      title: args.title,
      ruleId: args.ruleId,
      severity: args.severity,
      file: args.file,
      line: args.line,
      evidence: cleanEvidence,
      explanation: args.explanation,
      fixHint: args.fixHint,
    }),
  };
}
