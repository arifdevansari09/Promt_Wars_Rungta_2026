/**
 * Grid of AI-suggested tests, each showing the target file, framework, rationale, code block,
 * and a copy button. Shows an empty state when the AI run produced no suggestions.
 */

import type { SuggestedTest } from '@/lib/schemas';
import { CopyButton } from './CopyButton';

/**
 * Renders AI test suggestions as a two-column card grid.
 *
 * @param props.tests - Suggested tests from the report.
 */
export function TestsPanel({ tests }: { tests: SuggestedTest[] }) {
  if (tests.length === 0) {
    return (
      <div className="rounded border border-border bg-surface p-8 text-center text-sm text-muted">
        No AI test suggestions were generated for this run.
      </div>
    );
  }

  return (
    <section aria-labelledby="tests-heading" className="flex flex-col gap-4">
      <h3 id="tests-heading" className="text-[18px] leading-6 font-semibold text-fg">
        Suggested tests
      </h3>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {tests.map((item, idx) => (
          <article
            key={`${item.file}-${idx}`}
            className="p-6 rounded bg-surface border border-border flex flex-col gap-4"
          >
            <header className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="font-mono text-[13px] font-medium text-fg truncate">{item.file}</h4>
                <p className="text-xs text-muted">
                  {item.framework} — {item.rationale}
                </p>
              </div>
              <CopyButton text={item.testCode} label="Copy" />
            </header>
            <pre className="p-4 rounded bg-bg border border-border font-mono text-xs text-fg overflow-x-auto">
              <code>{item.testCode}</code>
            </pre>
          </article>
        ))}
      </div>
    </section>
  );
}
