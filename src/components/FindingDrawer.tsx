'use client';

/**
 * Right-side modal drawer showing a single finding: severity, location, explanation, evidence,
 * fix hint, and a copy button for the generated fix prompt. Traps focus while open.
 */

import { useEffect, useRef } from 'react';
import { DIMENSION_LABELS } from '@/lib/prompts';
import type { Finding } from '@/lib/schemas';
import { CopyButton } from './CopyButton';
import { XIcon } from './Icons';
import { SeverityBadge } from './SeverityBadge';

interface FindingDrawerProps {
  /** Finding to display; `null` keeps the drawer closed. */
  finding: Finding | null;
  onClose: () => void;
}

/**
 * Modal dialog for finding details. While open it focuses the close button, closes on Escape,
 * wraps Tab/Shift+Tab within the dialog, and restores focus to the previously active element.
 * Clicking the backdrop closes the drawer; clicks inside do not.
 *
 * @param props - Active finding and close handler.
 */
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
        className="w-full md:w-[440px] h-full bg-surface dark:bg-surface-elevated border-l border-border flex flex-col"
      >
        <header className="flex items-center justify-between gap-4 px-6 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <SeverityBadge severity={finding.severity} />
            <span className="text-[13px] text-muted">{DIMENSION_LABELS[finding.dimension]}</span>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close finding drawer"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center p-1.5 rounded border border-border text-muted hover:text-fg"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <h3 id="drawer-finding-title" className="text-[18px] leading-6 font-semibold text-fg">
              {finding.title}
            </h3>
            <span className="font-mono text-xs text-muted">
              {location} · {finding.ruleId} ({finding.source})
            </span>
          </div>

          <section className="flex flex-col gap-1">
            <h4 className="text-sm font-semibold text-fg">Explanation</h4>
            <p className="text-sm leading-relaxed text-muted">{finding.explanation}</p>
          </section>

          <section className="flex flex-col gap-1">
            <h4 className="text-sm font-semibold text-fg">Evidence</h4>
            <pre className="p-4 rounded bg-bg border border-border font-mono text-xs text-fg overflow-x-auto whitespace-pre-wrap">
              <code>{finding.evidence}</code>
            </pre>
          </section>

          <section className="flex flex-col gap-1">
            <h4 className="text-sm font-semibold text-fg">Fix hint</h4>
            <p className="text-sm leading-relaxed text-muted">{finding.fixHint}</p>
          </section>
        </div>

        <footer className="px-6 py-4 border-t border-border flex items-center justify-end">
          <CopyButton
            text={finding.fixPrompt}
            label="Copy fix prompt"
            variant="primary"
            className="w-full sm:w-auto"
          />
        </footer>
      </div>
    </div>
  );
}
