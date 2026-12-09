/**
 * Secrets analyzer.
 *
 * Flags committed environment files, known credential formats (AWS, Google, private keys)
 * and generic `key = "value"` assignments. Every secret is masked before it reaches a
 * finding, so reports and logs never contain a usable credential.
 */
import type { Finding, RepoFile, RepoMeta } from '../schemas';
import { createFinding, getLineNumber, isTestFilePath, maskSecret } from './helpers';

/** AWS access key ids: `AKIA` prefix followed by 16 uppercase alphanumerics. */
const AWS_KEY_RE = /\bAKIA[0-9A-Z]{16}\b/g;
/** Google API keys: `AIza` prefix followed by 35 URL-safe characters. */
const GOOGLE_KEY_RE = /\bAIza[0-9A-Za-z_-]{35}\b/g;
/** PEM private key headers for the common RSA/EC/DSA/OpenSSH variants. */
const PRIVATE_KEY_RE = /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g;
/** Generic `api_key = "..."`, `token: '...'` style assignments with a value of 8+ chars. */
const GENERIC_SECRET_RE = /\b(api[_-]?key|secret|token|password)\s*[:=]\s*['"]([^'"]{8,})['"]/gi;

/**
 * Values that look like credentials but are clearly placeholders (`your_`, `changeme`,
 * `xxxx`, already-masked `****`). Matched values are skipped to keep noise low.
 */
const PLACEHOLDER_RE = /^(your[_-]|example|placeholder|changeme|dummy|test|xxxx|\*{4})/i;

/**
 * Scans the repository tree for committed `.env` variants and downloaded files for
 * hardcoded credentials.
 *
 * `.env.example`/`.sample`/`.template` files are allowed by design, and test files and
 * `.example` files are excluded from content scanning to avoid fixture false positives.
 *
 * @param files Downloaded files with contents.
 * @param meta Repository metadata; its tree is the source of truth for `.env` detection.
 * @returns Findings tagged with the `security` dimension.
 */
export function analyzeSecrets(files: RepoFile[], meta: RepoMeta): Finding[] {
  const findings: Finding[] = [];
  const repoFullName = `${meta.owner}/${meta.name}`;

  for (const entry of meta.tree) {
    const base = entry.path.split('/').pop() ?? '';
    if (
      base === '.env' ||
      (base.startsWith('.env.') &&
        !base.endsWith('.example') &&
        !base.endsWith('.sample') &&
        !base.endsWith('.template'))
    ) {
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'SEC005',
          dimension: 'security',
          severity: 'critical',
          title: 'Committed environment file (.env)',
          file: entry.path,
          line: 1,
          evidence: `Committed file: ${entry.path}`,
          explanation: 'Environment files often contain live API keys and credentials.',
          fixHint:
            'Remove the .env file from git tracking, add .env* to .gitignore, and rotate any exposed keys.',
        }),
      );
    }
  }

  for (const file of files) {
    if (isTestFilePath(file.path) || file.path.endsWith('.example')) continue;

    for (const match of file.content.matchAll(AWS_KEY_RE)) {
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'SEC001',
          dimension: 'security',
          severity: 'critical',
          title: 'Possible hardcoded AWS access key',
          file: file.path,
          line: getLineNumber(file.content, match.index ?? 0),
          evidence: `Key: ${maskSecret(match[0])}`,
          explanation: 'Hardcoded AWS keys in public repositories can be exploited immediately.',
          fixHint: 'Move the key to an environment variable and revoke/rotate the exposed AWS key.',
        }),
      );
    }

    for (const match of file.content.matchAll(GOOGLE_KEY_RE)) {
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'SEC002',
          dimension: 'security',
          severity: 'critical',
          title: 'Possible hardcoded Google API key',
          file: file.path,
          line: getLineNumber(file.content, match.index ?? 0),
          evidence: `Key: ${maskSecret(match[0])}`,
          explanation:
            'Exposed Google API keys can lead to quota exhaustion or unauthorized billing.',
          fixHint:
            'Store GEMINI_API_KEY in server-side environment variables and regenerate the key.',
        }),
      );
    }

    for (const match of file.content.matchAll(PRIVATE_KEY_RE)) {
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'SEC003',
          dimension: 'security',
          severity: 'critical',
          title: 'Committed private key header',
          file: file.path,
          line: getLineNumber(file.content, match.index ?? 0),
          evidence: maskSecret(match[0]),
          explanation: 'Private cryptographic keys must never be committed to source control.',
          fixHint: 'Delete the private key from the repository and revoke/reissue the certificate.',
        }),
      );
    }

    for (const match of file.content.matchAll(GENERIC_SECRET_RE)) {
      const value = match[2] ?? '';
      // Skip documented placeholders and values that are already read from the environment.
      if (PLACEHOLDER_RE.test(value) || value.includes('process.env')) continue;
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'SEC004',
          dimension: 'security',
          severity: 'high',
          title: `Hardcoded ${match[1] ?? 'secret'} assignment`,
          file: file.path,
          line: getLineNumber(file.content, match.index ?? 0),
          evidence: `${match[1] ?? 'secret'} = ${maskSecret(value)}`,
          explanation: 'Hardcoded credentials in source files risk unauthorized access.',
          fixHint: 'Read this credential from process.env / os.environ instead of hardcoding it.',
        }),
      );
    }
  }

  return findings;
}
