import { HistoryEntrySchema, type HistoryEntry, type Report } from './schemas';
import { z } from 'zod';

const HISTORY_KEY = 'preflight:history:v1';
const MAX_HISTORY = 5;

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

export function getPreviousScore(history: HistoryEntry[], repoFullName: string, currentTimestamp: string): number | null {
  const match = history.find(
    (item) => item.repo === repoFullName && item.timestamp !== currentTimestamp,
  );
  return match ? match.overall : null;
}
