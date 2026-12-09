'use client';

/**
 * Report header: repository identity, export/refresh actions, and any non-fatal notices returned
 * with the report. Purely presentational; the parent owns the report state.
 */

import type { Report } from '@/lib/schemas';
import { CopyButton } from './CopyButton';
import { DownloadIcon, RefreshCwIcon } from './Icons';

interface ReportHeaderProps {
  report: Report;
  /** Pre-rendered Markdown export, copied via {@link CopyButton}. */
  markdownText: string;
  onReanalyze: () => void;
  onReset: () => void;
}

/**
 * Renders the repo name, branch, commit, analyzed size, and the four header actions. The JSON
 * download is generated on demand from the report via a temporary object URL.
 *
 * @param props - Report data and the re-analyze/reset callbacks.
 */
export function ReportHeader({ report, markdownText, onReanalyze, onReset }: ReportHeaderProps) {
  const repoFullName = `${report.repo.owner}/${report.repo.name}`;

  /** Serializes the report to a pretty-printed JSON file via a temporary object URL. */
  function handleDownloadJson() {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.repo.owner}-${report.repo.name}-preflight.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-border">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-2xl leading-8 font-semibold font-mono text-fg">
              {repoFullName}
            </span>
            <span className="px-2 py-0.5 rounded-sm border border-border bg-surface font-mono text-xs text-muted">
              {report.repo.branch}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
            <span className="font-mono">commit {report.repo.sha.slice(0, 7)}</span>
            <span className="tabular-nums">
              {report.filesAnalyzed} files analyzed · {report.repo.sizeKb} KB
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded bg-transparent border border-border text-fg text-sm font-medium hover:bg-surface-elevated"
          >
            New repo
          </button>
          <button
            type="button"
            onClick={handleDownloadJson}
            className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded bg-transparent border border-border text-fg text-sm font-medium hover:bg-surface-elevated"
          >
            <DownloadIcon className="w-4 h-4" />
            <span>Download JSON</span>
          </button>
          <CopyButton text={markdownText} label="Copy Markdown" />
          <button
            type="button"
            onClick={onReanalyze}
            className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded bg-accent text-accent-fg text-sm font-medium hover:opacity-90"
          >
            <RefreshCwIcon className="w-4 h-4" />
            <span>Re-analyze</span>
          </button>
        </div>
      </section>

      {report.warnings.length > 0 && (
        <div
          role="status"
          className="rounded border border-border-strong bg-surface-elevated p-4 text-sm text-fg space-y-1"
        >
          <div className="font-semibold">Notices</div>
          <ul className="list-disc pl-5 text-xs text-muted space-y-1">
            {report.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
