/**
 * Client-side analysis history.
 *
 * Persists the last few scores in `localStorage` so the UI can show a delta between runs.
 * Every read is SSR-safe and tolerant of corrupt or unavailable storage.
 */
import { HistoryEntrySchema, type HistoryEntry, type Report } from './schemas';
import { z } from 'zod';

/** Storage key, versioned so the shape can change without crashing older clients. */
const HISTORY_KEY = 'preflight:history:v1';
/** Keep the five most recent runs; enough for a trend without growing storage unbounded. */
const MAX_HISTORY = 5;

/**
 * Reads the stored history.
 *
 * Returns an empty list during server rendering and when the stored JSON is missing,
 * unparsable or fails schema validation.
 *
 * @returns Up to {@link MAX_HISTORY} entries, newest first.
 */
export function readHistory(): HistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = z.array(HistoryEntrySchema).safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data.slice(0, MAX_HISTORY) : [];
  } catch {
    return [];
  }
}

/**
 * Prepends the current report to the stored history and persists the trimmed list.
 *
 * The short sha (first 7 characters) is stored to keep entries compact. Storage write
 * failures (quota, private mode) are ignored, but the updated list is still returned so the
 * current session reflects the new run.
 *
 * @param report Freshly generated report.
 * @returns Updated history, newest first.
 */
export function saveHistory(report: Report): HistoryEntry[] {
  const repo = `${report.repo.owner}/${report.repo.name}`;
  const entry: HistoryEntry = {
    repo,
    sha: report.repo.sha.slice(0, 7),
    overall: report.overall,
    grade: report.grade,
    timestamp: report.analyzedAt,
  };
  const existing = readHistory();
  const next = [entry, ...existing].slice(0, MAX_HISTORY);

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }
  return next;
}

/**
 * Finds the score of the most recent previous run of the same repository.
 *
 * The current run's own entry is excluded by timestamp, so the comparison is against the
 * run before it.
 *
 * @param history Stored history, newest first.
 * @param repoFullName `owner/name` of the repository being compared.
 * @param currentTimestamp Timestamp of the run just completed.
 * @returns Previous overall score, or `null` when this is the first run.
 */
export function getPreviousScore(
  history: HistoryEntry[],
  repoFullName: string,
  currentTimestamp: string,
): number | null {
  const match = history.find(
    (item) => item.repo === repoFullName && item.timestamp !== currentTimestamp,
  );
  return match ? match.overall : null;
}
