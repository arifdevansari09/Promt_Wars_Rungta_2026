import type { Grade } from '@/lib/schemas';

interface ScoreRingProps {
  score: number;
  grade: Grade;
  previousScore: number | null;
}

export function ScoreRing({ score, grade, previousScore }: ScoreRingProps) {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;
  const delta = previousScore !== null ? score - previousScore : null;

  return (
    <div className="flex items-center gap-6">
      <div className="relative w-28 h-28 flex items-center justify-center shrink-0">
        <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="var(--border)"
            strokeWidth="8"
          />
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="var(--fg)"
            strokeWidth="8"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold tracking-tight">{score}</span>
          <span className="text-xs text-muted">/ 100</span>
        </div>
      </div>

      <div className="space-y-1">
        <div className="text-sm text-muted">Overall Score</div>
        <div className="text-xl font-semibold">Grade {grade}</div>
        {delta !== null && (
          <div className="text-xs font-medium text-muted">
            Change vs previous run: {delta >= 0 ? `+${delta}` : delta} pts
          </div>
        )}
      </div>
    </div>
  );
}
