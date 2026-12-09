/**
 * Security analyzer for dangerous language and runtime APIs.
 *
 * Matches known injection sinks (eval, innerHTML, string-built SQL, shell=True, unsafe
 * deserialization) plus plaintext `http://` endpoints. Markdown and test files are skipped
 * because they routinely contain illustrative snippets.
 */
import type { Finding, RepoFile, RepoMeta } from '../schemas';
import { createFinding, getLineNumber, isTestFilePath } from './helpers';

/** Shape of a single regex-based security rule. */
interface DangerousRule {
  ruleId: string;
  severity: 'high' | 'medium';
  title: string;
  regex: RegExp;
  explanation: string;
  fixHint: string;
}

/**
 * Rule table for SEC010-SEC013 and SEC015.
 *
 * Patterns are deliberately broad and intentionally not exhaustive: this is a fast
 * pre-flight signal, so a few false negatives are traded for zero parsing dependencies.
 */
const RULES: DangerousRule[] = [
  {
    ruleId: 'SEC010',
    severity: 'high',
    title: 'Dynamic code execution via eval or new Function',
    regex: /\b(?:eval\s*\(|new\s+Function\s*\()/g,
    explanation: 'Executing dynamic strings as code enables arbitrary code injection.',
    fixHint: 'Replace eval/new Function with safe parsing (JSON.parse) or explicit dispatch.',
  },
  {
    ruleId: 'SEC011',
    severity: 'high',
    title: 'Potential XSS sink (innerHTML / dangerouslySetInnerHTML)',
    regex: /(?:\.innerHTML\s*=|dangerouslySetInnerHTML)/g,
    explanation: 'Injecting raw HTML without sanitization can lead to Cross-Site Scripting (XSS).',
    fixHint: 'Use textContent or React JSX escaping instead of raw HTML injection.',
  },
  {
    ruleId: 'SEC012',
    severity: 'high',
    title: 'Possible SQL string interpolation',
    regex: /(?:`|\bf['"])[^'"`]*\b(?:SELECT|INSERT|UPDATE|DELETE)\b[^'"`]*\$\{[^}]+\}/gi,
    explanation: 'Building SQL queries with string interpolation risks SQL injection.',
    fixHint: 'Use parameterized queries or prepared statements instead of string interpolation.',
  },
  {
    ruleId: 'SEC013',
    severity: 'high',
    title: 'Subprocess invoked with shell=True',
    regex: /subprocess\.\w+\([^)]*shell\s*=\s*True/g,
    explanation: 'shell=True passes commands through a shell, risking command injection.',
    fixHint: 'Pass an argument list with shell=False (the default).',
  },
  {
    ruleId: 'SEC015',
    severity: 'high',
    title: 'Unsafe deserialization (pickle.loads / yaml.load)',
    regex: /\b(?:pickle\.loads\s*\(|yaml\.load\s*\((?![^)]*SafeLoader))/g,
    explanation: 'Untrusted pickle or yaml.load payloads can execute arbitrary Python code.',
    fixHint: 'Use json.loads or yaml.safe_load instead.',
  },
];

/**
 * Matches plain-HTTP URLs, excluding localhost, loopback and the w3.org XML namespace,
 * which are safe or unavoidable in practice.
 */
const HTTP_URL_RE =
  /http:\/\/(?!localhost\b|127\.0\.0\.1\b|0\.0\.0\.0\b|www\.w3\.org\b)[^\s'"`)]+/gi;

/**
 * Scans every non-test, non-Markdown file for dangerous API usage and insecure URLs.
 *
 * @param files Downloaded files with contents.
 * @param meta Repository metadata, used for the repo name attached to findings.
 * @returns Findings tagged with the `security` dimension, one per match.
 */
export function analyzeDangerousApis(files: RepoFile[], meta: RepoMeta): Finding[] {
  const findings: Finding[] = [];
  const repoFullName = `${meta.owner}/${meta.name}`;

  for (const file of files) {
    if (isTestFilePath(file.path) || file.path.endsWith('.md')) continue;

    for (const rule of RULES) {
      for (const match of file.content.matchAll(rule.regex)) {
        findings.push(
          createFinding({
            repoFullName,
            ruleId: rule.ruleId,
            dimension: 'security',
            severity: rule.severity,
            title: rule.title,
            file: file.path,
            line: getLineNumber(file.content, match.index ?? 0),
            evidence: match[0],
            explanation: rule.explanation,
            fixHint: rule.fixHint,
          }),
        );
      }
    }

    for (const match of file.content.matchAll(HTTP_URL_RE)) {
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'SEC014',
          dimension: 'security',
          severity: 'medium',
          title: 'Unencrypted http:// endpoint',
          file: file.path,
          line: getLineNumber(file.content, match.index ?? 0),
          evidence: match[0],
          explanation: 'Plain HTTP traffic can be intercepted or tampered with in transit.',
          fixHint: 'Upgrade the endpoint URL to https://.',
        }),
      );
    }
  }

  return findings;
}
