import { DIMENSION_LABELS } from '@/lib/prompts';
import type { Dimension, DimensionScore } from '@/lib/schemas';

interface DimensionCardProps {
  item: DimensionScore;
  onSelect: (dimension: Dimension) => void;
}

export function DimensionCard({ item, onSelect }: DimensionCardProps) {
  const label = DIMENSION_LABELS[item.dimension];
  const isNa = item.score === null;

  return (
    <button
      type="button"
      onClick={() => onSelect(item.dimension)}
      className="w-full text-left rounded-xl border border-border bg-surface p-4 hover:border-border-strong transition-colors space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-sm text-fg">{label}</span>
        <span className="text-sm font-mono font-semibold text-fg">
          {isNa ? 'N/A' : `${item.score}/100`}
        </span>
      </div>

      <div className="w-full h-1.5 rounded-full bg-surface-elevated overflow-hidden border border-border">
        <div
          className="h-full bg-fg"
          style={{ width: `${isNa ? 0 : item.score}%` }}
        />
      </div>

      <p className="text-xs text-muted line-clamp-2">{item.rationale}</p>

      <div className="text-xs text-muted">
        {isNa
          ? 'Not applicable — no UI files found'
          : `${item.findingCount} ${item.findingCount === 1 ? 'finding' : 'findings'}`}
      </div>
    </button>
  );
}
