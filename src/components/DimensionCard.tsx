/**
 * Clickable score card for one quality dimension. Shows the label, finding count, score or
 * N/A (when the dimension does not apply), a score bar, and a two-line rationale.
 */

import { DIMENSION_LABELS } from '@/lib/prompts';
import type { Dimension, DimensionScore } from '@/lib/schemas';

interface DimensionCardProps {
  item: DimensionScore;
  /** Invoked with the card's dimension to open the filtered findings view. */
  onSelect: (dimension: Dimension) => void;
}

/**
 * Renders a single dimension summary as a button so the whole card is keyboard-activatable.
 *
 * @param props - Dimension score and selection callback.
 */
export function DimensionCard({ item, onSelect }: DimensionCardProps) {
  const label = DIMENSION_LABELS[item.dimension];
  const isNa = item.score === null;

  return (
    <button
      type="button"
      onClick={() => onSelect(item.dimension)}
      className="w-full text-left p-4 rounded bg-surface border border-border hover:bg-surface-elevated transition-colors flex flex-col justify-between gap-2"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-fg">{label}</span>
        <span className="text-xs font-medium tabular-nums text-muted">
          {item.findingCount} {item.findingCount === 1 ? 'finding' : 'findings'}
        </span>
      </div>

      <div className="flex items-baseline gap-2">
        <span
          className={`text-2xl font-semibold tracking-tight tabular-nums ${
            isNa ? 'text-muted' : 'text-fg'
          }`}
        >
          {isNa ? 'N/A' : item.score}
        </span>
      </div>

      <div className="w-full h-1 rounded-full bg-border overflow-hidden">
        {!isNa && <div className="h-full bg-fg rounded-full" style={{ width: `${item.score}%` }} />}
      </div>

      <p className="text-[13px] leading-5 text-muted line-clamp-2">{item.rationale}</p>
    </button>
  );
}
