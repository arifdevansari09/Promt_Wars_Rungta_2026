/**
 * Accessibility (a11y) static analyzer.
 *
 * Scans UI markup for common WCAG failures such as missing alt text, labels, landmarks and
 * focus styles. Repositories without UI files produce no findings so the accessibility
 * dimension can be marked not applicable.
 */
import type { Finding, RepoFile, RepoMeta } from '../schemas';
import { createFinding, getLineNumber, isTestFilePath } from './helpers';

/** Extensions treated as UI markup for the accessibility checks. */
const UI_EXT_RE = /\.(html|htm|jsx|tsx|vue|svelte)$/i;

/**
 * Reports whether the repository ships any UI markup.
 *
 * Checks both the git tree (so skipped or oversized UI files still count) and the files
 * whose contents were downloaded.
 *
 * @param meta Repository metadata including the full file tree.
 * @param files Downloaded files with contents.
 * @returns `true` when at least one path matches {@link UI_EXT_RE}.
 */
export function hasUiFiles(meta: RepoMeta, files: RepoFile[]): boolean {
  return (
    meta.tree.some((e) => e.type === 'blob' && UI_EXT_RE.test(e.path)) ||
    files.some((f) => UI_EXT_RE.test(f.path))
  );
}

/**
 * Runs accessibility rules AX001-AX008 over the downloaded UI and CSS files.
 *
 * Test files are excluded from markup checks. Violations that cannot be attributed to a
 * single file (no `<main>` landmark) are reported repo-wide with a `null` location.
 *
 * @param files Downloaded files with contents.
 * @param meta Repository metadata used for UI detection and the reported repo name.
 * @returns One finding per violation; empty when the repository has no UI markup.
 */
export function analyzeA11y(files: RepoFile[], meta: RepoMeta): Finding[] {
  if (!hasUiFiles(meta, files)) return [];

  const findings: Finding[] = [];
  const repoFullName = `${meta.owner}/${meta.name}`;
  const uiFiles = files.filter((f) => UI_EXT_RE.test(f.path) && !isTestFilePath(f.path));

  let foundMainLandmark = false;

  for (const file of uiFiles) {
    if (/<main\b|role=["']main["']/i.test(file.content)) {
      foundMainLandmark = true;
    }

    for (const match of file.content.matchAll(/<img\b(?![^>]*\balt\s*=)[^>]*>/gi)) {
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'AX001',
          dimension: 'accessibility',
          severity: 'high',
          title: '<img> element missing alt attribute',
          file: file.path,
          line: getLineNumber(file.content, match.index ?? 0),
          evidence: match[0],
          explanation: 'Screen readers rely on alt text to describe images.',
          fixHint: 'Add a descriptive alt="..." attribute (or alt="" for decorative images).',
        }),
      );
    }

    for (const match of file.content.matchAll(/<html\b(?![^>]*\blang\s*=)[^>]*>/gi)) {
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'AX004',
          dimension: 'accessibility',
          severity: 'high',
          title: '<html> tag missing lang attribute',
          file: file.path,
          line: getLineNumber(file.content, match.index ?? 0),
          evidence: match[0],
          explanation:
            'Assistive technologies need lang="en" to select the correct pronunciation rules.',
          fixHint: 'Add lang="en" to the root <html> element.',
        }),
      );
    }

    for (const match of file.content.matchAll(
      /<(?:div|span)\b(?=[^>]*\bonClick\s*=)(?![^>]*\brole\s*=)[^>]*>/gi,
    )) {
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'AX005',
          dimension: 'accessibility',
          severity: 'high',
          title: 'Clickable non-interactive element without role/tabIndex',
          file: file.path,
          line: getLineNumber(file.content, match.index ?? 0),
          evidence: match[0],
          explanation: 'Clickable div/span elements are unreachable by keyboard users.',
          fixHint: 'Replace with a native <button> element or add role="button" and tabIndex={0}.',
        }),
      );
    }

    for (const match of file.content.matchAll(
      /<input\b(?![^>]*\b(?:aria-label|aria-labelledby|id)\s*=)[^>]*>/gi,
    )) {
      if (/type\s*=\s*["']hidden["']/i.test(match[0])) continue;
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'AX003',
          dimension: 'accessibility',
          severity: 'medium',
          title: '<input> without label association or aria-label',
          file: file.path,
          line: getLineNumber(file.content, match.index ?? 0),
          evidence: match[0],
          explanation: 'Inputs without an id/label pair or aria-label are announced generically.',
          fixHint: 'Associate a <label htmlFor="..."> or add aria-label.',
        }),
      );
    }

    for (const match of file.content.matchAll(
      /<(button|a)\b(?![^>]*\baria-label\s*=)[^>]*>\s*(?:<svg\b[\s\S]*?<\/svg>)?\s*<\/\1>/gi,
    )) {
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'AX002',
          dimension: 'accessibility',
          severity: 'high',
          title: `<${match[1]}> has no accessible text or aria-label`,
          file: file.path,
          line: getLineNumber(file.content, match.index ?? 0),
          evidence: match[0],
          explanation: 'Icon-only buttons and links must have an accessible name.',
          fixHint: 'Add visible text or an aria-label="..." attribute.',
        }),
      );
    }

    if (/<head\b/i.test(file.content) && !/<title\b/i.test(file.content)) {
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'AX007',
          dimension: 'accessibility',
          severity: 'low',
          title: 'HTML document missing <title>',
          file: file.path,
          line: 1,
          evidence: '<head> found without <title>',
          explanation: 'Page titles orient screen reader users and browser tabs.',
          fixHint: 'Add a descriptive <title> inside <head> or Next.js metadata.',
        }),
      );
    }
  }

  for (const cssFile of files.filter((f) => f.path.endsWith('.css'))) {
    const outlineMatch = /outline\s*:\s*(?:none|0)\b/i.exec(cssFile.content);
    // Only flag removed focus rings when no :focus-visible replacement exists in the file.
    if (outlineMatch && !/:focus-visible/.test(cssFile.content)) {
      findings.push(
        createFinding({
          repoFullName,
          ruleId: 'AX008',
          dimension: 'accessibility',
          severity: 'medium',
          title: 'Focus outline removed without :focus-visible replacement',
          file: cssFile.path,
          line: getLineNumber(cssFile.content, outlineMatch.index),
          evidence: outlineMatch[0],
          explanation: 'Removing focus outlines breaks keyboard navigation visibility.',
          fixHint: 'Provide a clear :focus-visible outline style.',
        }),
      );
    }
  }

  if (uiFiles.length > 0 && !foundMainLandmark) {
    findings.push(
      createFinding({
        repoFullName,
        ruleId: 'AX006',
        dimension: 'accessibility',
        severity: 'medium',
        title: 'No <main> landmark detected in UI files',
        file: null,
        line: null,
        evidence: 'No <main> or role="main" found in analyzed UI files',
        explanation: 'Landmarks allow keyboard and screen reader users to jump to main content.',
        fixHint: 'Wrap the primary page content in a <main> element.',
      }),
    );
  }

  return findings;
}
