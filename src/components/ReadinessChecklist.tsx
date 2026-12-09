import type { ReadinessCheck } from '@/lib/schemas';

export function ReadinessChecklist({ checks }: { checks: ReadinessCheck[] }) {
  const failedCount = checks.filter((c) => !c.passed).length;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-surface p-4 flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-fg">
            {failedCount === 0
              ? 'Ready to submit'
              : `${failedCount} ${failedCount === 1 ? 'issue' : 'issues'} to fix before submitting`}
          </h3>
          <p className="text-xs text-muted mt-1">
            Checks repository visibility, single branch rule, 10 MB size cap, .git link format, and docs.
          </p>
        </div>
        <span className="px-3 py-1 rounded border border-border-strong text-xs font-mono font-semibold">
          {checks.length - failedCount}/{checks.length} PASS
        </span>
      </div>

      <ul className="space-y-2">
        {checks.map((check) => (
          <li
            key={check.key}
            className="rounded-xl border border-border bg-surface p-4 flex items-start gap-3"
          >
            <span
              className={`inline-flex items-center justify-center px-2 py-0.5 rounded border text-xs font-mono font-semibold shrink-0 ${
                check.passed
                  ? 'bg-accent text-accent-fg border-accent'
                  : 'bg-bg text-fg border-border-strong'
              }`}
            >
              {check.passed ? 'PASS' : 'FAIL'}
            </span>
            <div className="space-y-1">
              <div className="text-sm font-medium text-fg">{check.label}</div>
              <div className="text-xs text-muted">{check.detail}</div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
