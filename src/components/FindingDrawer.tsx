'use client';

import { useEffect, useRef } from 'react';
import { DIMENSION_LABELS } from '@/lib/prompts';
import type { Finding } from '@/lib/schemas';
import { CopyButton } from './CopyButton';
import { SeverityBadge } from './SeverityBadge';

interface FindingDrawerProps {
  finding: Finding | null;
  onClose: () => void;
}

export function FindingDrawer({ finding, onClose }: FindingDrawerProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!finding) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!first || !last) return;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [finding, onClose]);

  if (!finding) return null;

  const location = finding.file
    ? finding.line
      ? `${finding.file}:${finding.line}`
      : finding.file
    : 'Repository-wide';

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-finding-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg h-full bg-bg border-l border-border p-6 overflow-y-auto flex flex-col gap-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <SeverityBadge severity={finding.severity} />
              <span className="text-xs font-mono text-muted">{finding.ruleId}</span>
              <span className="text-xs text-muted">
                {DIMENSION_LABELS[finding.dimension]}
              </span>
            </div>
            <h3 id="drawer-finding-title" className="text-lg font-semibold text-fg">
              {finding.title}
            </h3>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close finding details"
            className="min-h-[44px] min-w-[44px] px-3 rounded-lg border border-border bg-surface text-fg text-sm font-medium hover:border-border-strong"
          >
            Close
          </button>
        </div>

        <div className="text-xs font-mono text-muted border border-border rounded-lg p-3 bg-surface">
          Location: {location} ({finding.source} analysis)
        </div>

        <section className="space-y-1">
          <h4 className="text-sm font-semibold text-fg">Evidence</h4>
          <pre className="p-3 rounded-lg border border-border bg-surface text-xs font-mono overflow-x-auto whitespace-pre-wrap text-fg">
            {finding.evidence}
          </pre>
        </section>

        <section className="space-y-1">
          <h4 className="text-sm font-semibold text-fg">Why it matters</h4>
          <p className="text-sm text-muted">{finding.explanation}</p>
        </section>

        <section className="space-y-1">
          <h4 className="text-sm font-semibold text-fg">How to fix</h4>
          <p className="text-sm text-fg">{finding.fixHint}</p>
        </section>

        <section className="space-y-2 pt-2 border-t border-border">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-fg">Agent Fix Prompt</h4>
            <CopyButton text={finding.fixPrompt} label="Copy fix prompt" />
          </div>
          <pre className="p-3 rounded-lg border border-border bg-surface text-xs font-mono overflow-x-auto whitespace-pre-wrap text-muted">
            {finding.fixPrompt}
          </pre>
        </section>
      </div>
    </div>
  );
}
