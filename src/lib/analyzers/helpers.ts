import { buildFixPrompt } from '../prompts';
import type { Dimension, Finding, Severity } from '../schemas';

export function maskSecret(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length <= 4) return '****';
  return `${trimmed.slice(0, 4)}****`;
}

export function truncateEvidence(text: string): string {
  const singleLine = text.replace(/\s+/g, ' ').trim();
  return singleLine.length > 200 ? `${singleLine.slice(0, 197)}...` : singleLine;
}

export function getLineNumber(content: string, index: number): number {
  if (index <= 0) return 1;
  let line = 1;
  for (let i = 0; i < index && i < content.length; i += 1) {
    if (content[i] === '\n') line += 1;
  }
  return line;
}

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
