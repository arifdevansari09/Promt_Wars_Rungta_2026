import { DIMENSION_LABELS } from './prompts';
import type { Report } from './schemas';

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
