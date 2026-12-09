/**
 * Prompt and label helpers.
 *
 * Builds the "fix this finding" prompt copied from the UI and holds the display labels for
 * each scoring dimension. Pure string assembly with no I/O.
 */
import type { Dimension, Severity } from './schemas';

/** Values needed to describe a finding precisely enough for an agent to fix it. */
export interface FixPromptInput {
  repo: string;
  title: string;
  ruleId: string;
  severity: Severity;
  file: string | null;
  line: number | null;
  evidence: string;
  explanation: string;
  fixHint: string;
}

/**
 * Renders a self-contained prompt asking an AI coding agent to fix one finding.
 *
 * The location degrades from `file:line` to `file` to `repository`, matching how findings
 * may lack a location. The closing constraints line keeps edits scoped and test-backed.
 *
 * @param input Finding details.
 * @returns Multi-line prompt ready to copy.
 */
export function buildFixPrompt(input: FixPromptInput): string {
  const location = input.file
    ? input.line
      ? `${input.file}:${input.line}`
      : input.file
    : 'repository';

  return [
    `You are working in my repo "${input.repo}". Fix this issue.`,
    `Issue: ${input.title} (${input.ruleId}, severity ${input.severity})`,
    `File: ${location}`,
    `Evidence: ${input.evidence || 'N/A'}`,
    `Why it matters: ${input.explanation}`,
    `Do: ${input.fixHint}`,
    'Constraints: keep changes minimal, update/add tests, do not touch unrelated files.',
  ].join('\n');
}

/**
 * Human-readable label for each dimension, used in tables, PDFs and Markdown exports.
 * `readiness` is labelled "Docs & Readiness" because it covers submission paperwork.
 */
export const DIMENSION_LABELS: Record<Dimension, string> = {
  codeQuality: 'Code Quality',
  security: 'Security',
  efficiency: 'Efficiency',
  testing: 'Testing',
  accessibility: 'Accessibility',
  readiness: 'Docs & Readiness',
};
