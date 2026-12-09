/**
 * Severity indicators. A distinct filled/unfilled shape is paired with each label so severity is
 * never conveyed by color alone.
 */

import type { Severity } from '@/lib/schemas';

/**
 * Renders the shape for a severity level: solid square (critical), solid circle (high), half
 * circle (medium), ring (low), and dash (info).
 *
 * @param props.severity - Severity to depict.
 * @param props.className - Sizing/color classes; defaults to a 12px inline icon.
 */
export function SeverityShape({
  severity,
  className = 'w-3 h-3 shrink-0',
}: {
  severity: Severity;
  className?: string;
}) {
  if (severity === 'critical') {
    return (
      <svg className={className} viewBox="0 0 12 12" aria-hidden="true">
        <rect x="1" y="1" width="10" height="10" fill="currentColor" />
      </svg>
    );
  }
  if (severity === 'high') {
    return (
      <svg className={className} viewBox="0 0 12 12" aria-hidden="true">
        <circle cx="6" cy="6" r="5" fill="currentColor" />
      </svg>
    );
  }
  if (severity === 'medium') {
    return (
      <svg className={className} viewBox="0 0 12 12" aria-hidden="true">
        <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M6 1.5 A4.5 4.5 0 0 0 6 10.5 Z" fill="currentColor" />
      </svg>
    );
  }
  if (severity === 'low') {
    return (
      <svg className={className} viewBox="0 0 12 12" aria-hidden="true">
        <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 12 12" aria-hidden="true">
      <line
        x1="2"
        y1="6"
        x2="10"
        y2="6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Shape plus uppercase label; critical is bold, low and info are muted.
 *
 * @param props.severity - Severity to display.
 */
export function SeverityBadge({ severity }: { severity: Severity }) {
  const isBold = severity === 'critical';
  const isMuted = severity === 'low' || severity === 'info';

  return (
    <span
      className={`inline-flex items-center gap-2 text-xs tracking-wide uppercase ${
        isBold ? 'font-bold text-fg' : isMuted ? 'font-medium text-muted' : 'font-medium text-fg'
      }`}
    >
      <SeverityShape severity={severity} />
      <span>{severity.toUpperCase()}</span>
    </span>
  );
}
