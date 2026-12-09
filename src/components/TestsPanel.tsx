import type { SuggestedTest } from '@/lib/schemas';
import { CopyButton } from './CopyButton';

export function TestsPanel({ tests }: { tests: SuggestedTest[] }) {
  if (tests.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">
        No AI test suggestions were generated for this run.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {tests.map((item, idx) => (
        <article
          key={`${item.file}-${idx}`}
          className="rounded-xl border border-border bg-surface p-5 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold font-mono text-fg">{item.file}</h3>
              <p className="text-xs text-muted">
                Framework: {item.framework} — {item.rationale}
              </p>
            </div>
            <CopyButton text={item.testCode} label="Copy test" />
          </div>
          <pre className="p-4 rounded-lg border border-border bg-bg text-xs font-mono overflow-x-auto text-fg">
            {item.testCode}
          </pre>
        </article>
      ))}
    </div>
  );
}
