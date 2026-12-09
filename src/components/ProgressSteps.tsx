'use client';

import type { ProgressEventPayload, ProgressStep } from '@/lib/schemas';

const STEPS: Array<{ key: ProgressStep; label: string }> = [
  { key: 'fetch', label: 'Fetching repository' },
  { key: 'analyze', label: 'Static analysis' },
  { key: 'ai', label: 'AI review' },
  { key: 'score', label: 'Scoring' },
];

interface ProgressStepsProps {
  progress: ProgressEventPayload;
  onCancel: () => void;
}

export function ProgressSteps({ progress, onCancel }: ProgressStepsProps) {
  const activeIdx = STEPS.findIndex((s) => s.key === progress.step);

  return (
    <section
      aria-label="Analysis progress"
      className="rounded-xl border border-border bg-surface p-6 space-y-6"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold">Analyzing repository</h2>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] px-4 py-2 rounded-lg border border-border bg-bg text-fg text-sm font-medium hover:border-border-strong"
        >
          Cancel
        </button>
      </div>

      <div className="w-full h-2 rounded-full bg-surface-elevated overflow-hidden border border-border">
        <div
          className="h-full bg-accent transition-all duration-300"
          style={{ width: `${Math.min(100, Math.max(5, progress.pct))}%` }}
        />
      </div>

      <ol className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        {STEPS.map((step, idx) => {
          const isDone = progress.step === 'done' || (activeIdx >= 0 && idx < activeIdx);
          const isCurrent = idx === activeIdx && progress.step !== 'done';
          return (
            <li
              key={step.key}
              className={`rounded-lg border p-3 text-sm ${
                isCurrent
                  ? 'border-border-strong bg-surface-elevated font-semibold text-fg'
                  : isDone
                    ? 'border-border bg-bg text-fg'
                    : 'border-border bg-bg text-muted'
              }`}
            >
              <span className="mr-2" aria-hidden="true">
                {isDone ? '[x]' : isCurrent ? '[>]' : '[ ]'}
              </span>
              {step.label}
            </li>
          );
        })}
      </ol>

      <p role="status" aria-live="polite" className="text-sm text-muted">
        {progress.message} ({progress.pct}%)
      </p>
    </section>
  );
}
