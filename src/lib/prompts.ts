import type { Dimension, Severity } from './schemas';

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

export const DIMENSION_LABELS: Record<Dimension, string> = {
  codeQuality: 'Code Quality',
  security: 'Security',
  efficiency: 'Efficiency',
  testing: 'Testing',
  accessibility: 'Accessibility',
  readiness: 'Docs & Readiness',
};
