/**
 * Markdown report renderer.
 *
 * Turns a `Report` into a self-contained Markdown document for copy/download. Output is
 * capped (20 findings) so pasted reports stay readable; nothing here is used for scoring.
 */
import { DIMENSION_LABELS } from './prompts';
import type { Report } from './schemas';

/**
 * Renders a report as Markdown: header metadata, summary, dimension table, top fixes,
 * findings and the submission readiness checklist.
 *
 * Dimensions without a score render as `N/A` (accessibility is null when no UI exists), and
 * at most the first 20 findings are listed.
 *
 * @param report Report to render.
 * @returns Markdown document.
 */
export function reportToMarkdown(report: Report): string {
  const lines: string[] = [
    `# PreFlight AI Report: ${report.repo.owner}/${report.repo.name}`,
    '',
    `- **Branch:** ${report.repo.branch} (${report.repo.sha.slice(0, 7)})`,
    `- **Overall Score:** ${report.overall}/100 (Grade ${report.grade})`,
    `- **Analyzed:** ${report.analyzedAt}`,
    `- **Files Analyzed:** ${report.filesAnalyzed} (Skipped: ${report.filesSkipped})`,
    '',
    '## Summary',
    report.summary,
    '',
    '## Dimension Scores',
    '| Dimension | Score | Findings | Rationale |',
    '|---|---:|---:|---|',
  ];

  for (const dim of report.dimensions) {
    const scoreText = dim.score === null ? 'N/A' : `${dim.score}/100`;
    lines.push(
      `| ${DIMENSION_LABELS[dim.dimension]} | ${scoreText} | ${dim.findingCount} | ${dim.rationale} |`,
    );
  }

  if (report.topFixes.length > 0) {
    lines.push('', '## Top Fixes');
    report.topFixes.forEach((fix, idx) => {
      lines.push(`${idx + 1}. ${fix}`);
    });
  }

  if (report.findings.length > 0) {
    lines.push('', '## Findings');
    for (const f of report.findings.slice(0, 20)) {
      const loc = f.file ? (f.line ? `${f.file}:${f.line}` : f.file) : 'repository';
      lines.push(`- **[${f.severity.toUpperCase()}]** ${f.title} (\`${loc}\`) — ${f.fixHint}`);
    }
  }

  lines.push('', '## Submission Readiness');
  for (const check of report.readiness) {
    lines.push(`- [${check.passed ? 'x' : ' '}] ${check.label}: ${check.detail}`);
  }

  return lines.join('\n');
}
