'use client';

/**
 * Live progress panel shown while an analysis runs: percentage, a four-step checklist driven by
 * the latest SSE progress event, the current step's message, and a cancel action.
 */

import type { ProgressEventPayload, ProgressStep } from '@/lib/schemas';
import { CheckIcon } from './Icons';

const STEPS: Array<{ key: ProgressStep; label: string }> = [
  { key: 'fetch', label: 'Fetching repository' },
  { key: 'analyze', label: 'Static analysis' },
  { key: 'ai', label: 'AI review' },
  { key: 'score', label: 'Scoring' },
];

interface ProgressStepsProps {
  repoUrl: string;
  /** Latest progress event; the `done` step marks every row complete. */
  progress: ProgressEventPayload;
  /** Aborts the underlying request. */
  onCancel: () => void;
}

/**
 * Renders the audit progress. Steps before the active one are checked, the active one shows the
 * message in a polite live region, and later steps stay pending.
 *
 * @param props - Repository label, latest progress event, and cancel handler.
 */
export function ProgressSteps({ repoUrl, progress, onCancel }: ProgressStepsProps) {
  const activeIdx = STEPS.findIndex((s) => s.key === progress.step);

  return (
    <div className="flex-1 flex flex-col items-center justify-center py-8">
      <article className="w-full max-w-lg p-6 rounded bg-surface border border-border flex flex-col gap-6">
        <header className="flex items-center justify-between gap-4 border-b border-border pb-4">
          <div className="flex flex-col gap-1 min-w-0">
            <h2 className="text-[18px] leading-6 font-semibold text-fg">
              Running repository audit
            </h2>
            <span className="font-mono text-xs text-muted truncate">{repoUrl}</span>
          </div>
          <span className="text-xs font-medium tabular-nums text-muted shrink-0">
            {progress.pct}%
          </span>
        </header>

        <ol aria-label="Analysis progress" className="flex flex-col gap-4">
          {STEPS.map((step, idx) => {
            const isDone = progress.step === 'done' || (activeIdx >= 0 && idx < activeIdx);
            const isCurrent = idx === activeIdx && progress.step !== 'done';

            return (
              <li
                key={step.key}
                aria-current={isCurrent ? 'step' : undefined}
                className="flex items-start gap-4"
              >
                {isDone ? (
                  <div className="w-6 h-6 rounded-full border border-border bg-surface-elevated flex items-center justify-center shrink-0">
                    <CheckIcon className="w-3.5 h-3.5 text-fg" />
                  </div>
                ) : isCurrent ? (
                  <div className="w-6 h-6 rounded-full border-2 border-fg flex items-center justify-center shrink-0">
                    <span className="w-2 h-2 rounded-full bg-fg" />
                  </div>
                ) : (
                  <div className="w-6 h-6 rounded-full border border-border flex items-center justify-center shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-muted" />
                  </div>
                )}

                <div className="flex-1 flex flex-col gap-2 pt-0.5">
                  <span className={`text-sm font-medium ${isCurrent ? 'text-fg' : 'text-muted'}`}>
                    {step.label}
                  </span>
                  {isCurrent && (
                    <>
                      <div className="w-full h-1 rounded-full bg-border overflow-hidden">
                        <div
                          className="h-full bg-fg rounded-full transition-all duration-200"
                          style={{ width: `${Math.min(100, Math.max(8, progress.pct))}%` }}
                        />
                      </div>
                      <p role="status" aria-live="polite" className="text-[13px] text-muted">
                        {progress.message}
                      </p>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        <footer className="pt-4 border-t border-border flex items-center justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[40px] inline-flex items-center justify-center px-4 py-2 rounded bg-transparent border border-border text-fg text-sm font-medium hover:bg-surface-elevated"
          >
            Cancel
          </button>
        </footer>
      </article>
    </div>
  );
}
