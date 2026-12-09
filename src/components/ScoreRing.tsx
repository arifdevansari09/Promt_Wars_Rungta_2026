import type { Grade } from '@/lib/schemas';

interface ScoreRingProps {
  score: number;
  grade: Grade;
  previousScore: number | null;
}

export function ScoreRing({ score, grade, previousScore }: ScoreRingProps) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;
  const delta = previousScore !== null ? score - previousScore : null;

  return (
    <article className="lg:col-span-3 p-6 rounded bg-surface border border-border flex flex-col items-center justify-center gap-4">
      <div className="relative w-32 h-32 flex items-center justify-center">
        <svg className="w-32 h-32 -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="var(--border)"
            strokeWidth="6"
          />
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="var(--fg)"
            strokeWidth="6"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[40px] leading-[44px] font-bold tracking-tight tabular-nums text-fg">
            {score}
          </span>
          <span className="text-xs font-medium text-muted">Grade {grade}</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-muted">Overall score</span>
        {delta !== null && (
          <span className="inline-flex items-center px-1.5 py-0.5 rounded-sm border border-border text-xs font-medium tabular-nums text-fg">
            {delta >= 0 ? `+${delta}` : delta}
          </span>
        )}
      </div>
    </article>
  );
}
