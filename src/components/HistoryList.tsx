import type { HistoryEntry } from '@/lib/schemas';

interface HistoryListProps {
  entries: HistoryEntry[];
  onSelectRepo: (repoUrl: string) => void;
}

export function HistoryList({ entries, onSelectRepo }: HistoryListProps) {
  if (entries.length === 0) return null;

  return (
    <section aria-label="Recent analyses" className="space-y-3">
      <h2 className="text-sm font-semibold text-fg">Recent analyses</h2>
      <ul className="divide-y divide-border rounded-xl border border-border bg-surface overflow-hidden">
        {entries.map((entry, idx) => (
          <li
            key={`${entry.repo}-${entry.timestamp}-${idx}`}
            className="p-4 flex items-center justify-between gap-4"
          >
            <div className="min-w-0">
              <div className="text-sm font-medium font-mono text-fg truncate">{entry.repo}</div>
              <div className="text-xs text-muted">
                SHA {entry.sha} · Score {entry.overall}/100 (Grade {entry.grade})
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectRepo(`https://github.com/${entry.repo}`)}
              className="min-h-[44px] px-3 py-2 rounded-lg border border-border bg-bg text-fg text-xs font-medium hover:border-border-strong shrink-0"
            >
              Re-analyze
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
