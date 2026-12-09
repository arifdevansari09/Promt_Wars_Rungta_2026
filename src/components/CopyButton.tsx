'use client';

/**
 * Clipboard button with a transient "copied" state. Falls back to a hidden textarea +
 * `execCommand` when the async Clipboard API is unavailable.
 */

import { useState } from 'react';
import { CopyIcon } from './Icons';

interface CopyButtonProps {
  /** Payload written to the clipboard. */
  text: string;
  label: string;
  /** Text shown for two seconds after a successful copy. */
  copiedLabel?: string;
  variant?: 'secondary' | 'primary';
  className?: string;
}

/**
 * Renders a copy action and announces the result to screen readers via a polite live region.
 *
 * @param props - Button content, labels, and visual variant.
 */
export function CopyButton({
  text,
  label,
  copiedLabel = 'Copied',
  variant = 'secondary',
  className = '',
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'absolute';
        area.style.left = '-9999px';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        document.body.removeChild(area);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const baseStyle =
    variant === 'primary'
      ? 'bg-accent text-accent-fg hover:opacity-90 border-transparent'
      : 'bg-transparent border-border text-fg hover:bg-surface-elevated';

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded border text-sm font-medium transition-colors ${baseStyle} ${className}`}
    >
      <CopyIcon className="w-4 h-4 shrink-0" />
      <span>{copied ? copiedLabel : label}</span>
      <span className="sr-only" aria-live="polite">
        {copied ? `${label} copied to clipboard` : ''}
      </span>
    </button>
  );
}
