import type { Severity } from '@/lib/schemas';

const SEVERITY_CONFIG: Record<Severity, { symbol: string; label: string; style: string }> = {
  critical: {
    symbol: '◆',
    label: 'CRITICAL',
    style: 'bg-accent text-accent-fg border-accent font-semibold',
  },
  high: {
    symbol: '▲',
    label: 'HIGH',
    style: 'bg-surface-elevated text-fg border-border-strong font-semibold',
  },
  medium: {
    symbol: '■',
    label: 'MEDIUM',
    style: 'bg-surface text-fg border-border-strong font-medium',
  },
  low: {
    symbol: '●',
    label: 'LOW',
    style: 'bg-surface text-muted border-border font-medium',
  },
  info: {
    symbol: '○',
    label: 'INFO',
    style: 'bg-bg text-muted border-border border-dashed font-normal',
  },
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  const cfg = SEVERITY_CONFIG[severity];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border text-xs tracking-wide ${cfg.style}`}
    >
      <span aria-hidden="true">{cfg.symbol}</span>
      <span>{cfg.label}</span>
    </span>
  );
}
