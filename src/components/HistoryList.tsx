/**
 * Table of previous analyses with overall score, grade, date, and a re-analyze action.
 * Renders nothing when there is no history, so callers can place it unconditionally.
 */

import type { HistoryEntry } from '@/lib/schemas';

interface HistoryListProps {
  entries: HistoryEntry[];
  /** Receives a reconstructed GitHub URL for the clicked entry. */
  onSelectRepo: (repoUrl: string) => void;
}

/**
 * Renders the recent analyses table, newest first as provided by the caller.
 *
 * @param props - History entries and the re-analyze callback.
 */
export function HistoryList({ entries, onSelectRepo }: HistoryListProps) {
  if (entries.length === 0) return null;

  return (
    <section aria-labelledby="recent-heading" className="w-full max-w-2xl flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 id="recent-heading" className="text-sm font-semibold text-fg">
          Recent analyses
        </h2>
        <span className="text-xs font-medium tabular-nums text-muted">
          {entries.length} {entries.length === 1 ? 'repository' : 'repositories'}
        </span>
      </div>

      <div className="rounded border border-border bg-surface overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="border-b border-border bg-bg">
            <tr>
              <th scope="col" className="px-4 py-2 text-xs font-medium text-muted">
                Repository
              </th>
              <th scope="col" className="px-4 py-2 text-xs font-medium text-muted text-right">
                Score
              </th>
              <th scope="col" className="px-4 py-2 text-xs font-medium text-muted text-center">
                Grade
              </th>
              <th scope="col" className="px-4 py-2 text-xs font-medium text-muted text-right">
                Date
              </th>
              <th scope="col" className="px-4 py-2 text-xs font-medium text-muted text-right">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {entries.map((entry, idx) => (
              <tr
                key={`${entry.repo}-${entry.timestamp}-${idx}`}
                className="hover:bg-surface-elevated transition-colors"
              >
                <td className="px-4 py-2.5 font-mono text-[13px] text-fg">{entry.repo}</td>
                <td className="px-4 py-2.5 text-right text-sm font-medium tabular-nums text-fg">
                  {entry.overall}
                </td>
                <td className="px-4 py-2.5 text-center">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-sm border border-border text-xs font-medium text-fg">
                    {entry.grade}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right text-[13px] tabular-nums text-muted">
                  {entry.timestamp.slice(0, 10)}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => onSelectRepo(`https://github.com/${entry.repo}`)}
                    className="min-h-[36px] px-3 py-1 rounded border border-border bg-bg text-xs font-medium text-fg hover:bg-surface-elevated"
                  >
                    Re-analyze
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
