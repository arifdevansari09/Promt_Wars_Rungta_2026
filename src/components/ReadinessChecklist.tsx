/**
 * Submission readiness report: an at-a-glance pass/fail summary followed by the per-check list
 * with labels, details, and status pills.
 */

import type { ReadinessCheck } from '@/lib/schemas';
import { AlertCircleIcon, CheckCircleIcon, XCircleIcon } from './Icons';

/**
 * Renders the readiness checks, or a "ready to submit" banner when nothing failed.
 *
 * @param props.checks - Checklist entries produced by the readiness analyzer.
 */
export function ReadinessChecklist({ checks }: { checks: ReadinessCheck[] }) {
  const failedCount = checks.filter((c) => !c.passed).length;
  const passedCount = checks.length - failedCount;

  return (
    <section aria-labelledby="readiness-heading" className="flex flex-col gap-4">
      <h3 id="readiness-heading" className="text-[18px] leading-6 font-semibold text-fg">
        Readiness checklist
      </h3>

      <div className="flex items-center justify-between gap-4 px-6 py-4 rounded bg-surface-elevated border border-border">
        <div className="flex items-center gap-2">
          {failedCount === 0 ? (
            <CheckCircleIcon className="w-4 h-4 shrink-0 text-fg" />
          ) : (
            <AlertCircleIcon className="w-4 h-4 shrink-0 text-fg" />
          )}
          <span className="text-sm font-semibold text-fg">
            {failedCount === 0
              ? 'Ready to submit'
              : `${failedCount} ${failedCount === 1 ? 'issue' : 'issues'} to fix`}
          </span>
        </div>
        <span className="text-xs font-medium tabular-nums text-muted">
          {passedCount} of {checks.length} passed
        </span>
      </div>

      <ul className="rounded bg-surface border border-border divide-y divide-border">
        {checks.map((check) => (
          <li key={check.key} className="flex items-center justify-between gap-4 px-6 py-4">
            <div className="flex items-center gap-4">
              {check.passed ? (
                <CheckCircleIcon className="w-4 h-4 shrink-0 text-fg" />
              ) : (
                <XCircleIcon className="w-4 h-4 shrink-0 text-fg" />
              )}
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-fg">{check.label}</span>
                <span className="text-[13px] text-muted">{check.detail}</span>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-sm text-xs font-medium shrink-0 ${
                check.passed ? 'border border-border text-fg' : 'bg-accent text-accent-fg'
              }`}
            >
              {check.passed ? 'Pass' : 'Fail'}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
