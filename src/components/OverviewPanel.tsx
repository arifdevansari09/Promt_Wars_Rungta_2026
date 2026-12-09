'use client';

/**
 * Overview tab of the report: the AI summary, prioritized top fixes, and a per-dimension finding
 * distribution chart. Presentational only.
 */

import { DIMENSION_LABELS } from '@/lib/prompts';
import type { Report } from '@/lib/schemas';

interface OverviewPanelProps {
  report: Report;
}

/**
 * Renders the overview tab. The bar width in the distribution chart is relative to the dimension
 * with the most findings, so the chart stays readable regardless of absolute counts.
 *
 * @param props - The completed report.
 */
export function OverviewPanel({ report }: OverviewPanelProps) {
  const maxFindings = Math.max(1, ...report.dimensions.map((d) => d.findingCount));

  return (
    <div
      id="panel-overview"
      role="tabpanel"
      aria-labelledby="tab-overview"
      className="grid grid-cols-1 lg:grid-cols-12 gap-6"
    >
      <div className="lg:col-span-7 flex flex-col gap-6">
        <article className="p-6 rounded bg-surface border border-border flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-fg">AI summary</h3>
          <p className="text-sm leading-relaxed text-muted max-w-prose">{report.summary}</p>
        </article>

        {report.topFixes.length > 0 && (
          <article className="p-6 rounded bg-surface border border-border flex flex-col gap-4">
            <h3 className="text-sm font-semibold text-fg">Top fixes</h3>
            <ol className="flex flex-col gap-4">
              {report.topFixes.map((fix, idx) => (
                <li key={idx} className="flex items-start gap-4">
                  <span className="w-6 h-6 rounded-sm border border-border flex items-center justify-center shrink-0 font-mono text-xs tabular-nums text-fg">
                    {idx + 1}
                  </span>
                  <span className="text-sm text-fg pt-0.5">{fix}</span>
                </li>
              ))}
            </ol>
          </article>
        )}
      </div>

      <article className="lg:col-span-5 p-6 rounded bg-surface border border-border flex flex-col gap-4">
        <header className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-fg">Findings by dimension</h3>
          <span className="text-xs font-medium tabular-nums text-muted">
            {report.findings.length} total
          </span>
        </header>

        <div className="flex flex-col gap-4 pt-2">
          {report.dimensions.map((dim) => {
            const isNa = dim.score === null;
            const widthPct = isNa ? 0 : Math.round((dim.findingCount / maxFindings) * 100);
            return (
              <div key={dim.dimension} className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className={`text-[13px] ${isNa ? 'text-muted' : 'text-fg'}`}>
                    {DIMENSION_LABELS[dim.dimension]}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-muted">
                    {isNa ? 'N/A' : dim.findingCount}
                  </span>
                </div>
                <div className="w-full h-2 rounded-sm bg-border overflow-hidden">
                  {!isNa && (
                    <div className="h-full bg-fg rounded-sm" style={{ width: `${widthPct}%` }} />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </article>
    </div>
  );
}
