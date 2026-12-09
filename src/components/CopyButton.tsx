'use client';

import { useState } from 'react';
import { CopyIcon } from './Icons';

interface CopyButtonProps {
  text: string;
  label: string;
  copiedLabel?: string;
  variant?: 'secondary' | 'primary';
  className?: string;
}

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
