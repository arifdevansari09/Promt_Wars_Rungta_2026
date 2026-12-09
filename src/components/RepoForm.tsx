'use client';

/**
 * Repository URL entry form with client-side validation, inline errors, example shortcuts, and
 * support for an externally supplied error (e.g. a failed analysis from the parent page).
 */

import { useState, type FormEvent } from 'react';

interface RepoFormProps {
  onSubmit: (repoUrl: string) => void;
  disabled?: boolean;
  /** Error raised outside the form (for example by the API); shown until the input changes. */
  externalError?: string | null;
}

const EXAMPLES = [
  { label: 'vercel/next.js', url: 'https://github.com/vercel/next.js' },
  { label: 'pallets/flask', url: 'https://github.com/pallets/flask' },
];

/**
 * Validates that the input is an `https://github.com/owner/repo` URL and reports the result.
 * This is a fast pre-check only; the API re-validates and resolves branches.
 *
 * @param props - Submit handler, disabled flag, and optional external error.
 */
export function RepoForm({ onSubmit, disabled = false, externalError = null }: RepoFormProps) {
  const [url, setUrl] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const errorMessage = localError ?? externalError;

  /** Validates the trimmed URL locally before handing it to the parent. */
  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) {
      setLocalError('Enter a public GitHub repository URL.');
      return;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' || parsed.hostname !== 'github.com') {
        setLocalError('URL must start with https://github.com/');
        return;
      }
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length < 2) {
        setLocalError(
          'Include both owner and repository name (e.g. https://github.com/owner/repo).',
        );
        return;
      }
    } catch {
      setLocalError('Enter a valid URL (e.g. https://github.com/owner/repo).');
      return;
    }

    setLocalError(null);
    onSubmit(trimmed);
  }

  return (
    <article className="p-6 rounded bg-surface border border-border flex flex-col gap-4">
      <h2
        id="analyze-heading"
        className="text-[18px] leading-6 font-semibold tracking-tight text-fg"
      >
        Audit a repository
      </h2>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label htmlFor="repo-url-input" className="text-sm font-medium text-fg">
            GitHub repository URL
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="repo-url-input"
              name="repoUrl"
              type="url"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (localError) setLocalError(null);
              }}
              placeholder="https://github.com/vercel/next.js"
              aria-describedby="repo-url-hint repo-url-error"
              aria-invalid={Boolean(errorMessage)}
              disabled={disabled}
              className="flex-1 min-h-[44px] px-4 py-2 rounded bg-bg dark:bg-surface-elevated border border-border text-fg placeholder:text-disabled font-mono text-[13px]"
            />
            <button
              type="submit"
              disabled={disabled}
              className="min-h-[44px] inline-flex items-center justify-center px-6 py-2 rounded bg-accent text-accent-fg text-sm font-medium hover:opacity-90 disabled:opacity-50 shrink-0 transition-opacity"
            >
              Analyze
            </button>
          </div>
          <p id="repo-url-hint" className="text-[13px] text-muted">
            Public repositories only. Accepts standard URLs, .git suffix, or /tree/branch links.
          </p>
          {errorMessage ? (
            <p id="repo-url-error" role="alert" className="text-sm font-medium text-fg">
              {errorMessage}
            </p>
          ) : (
            <span id="repo-url-error" className="sr-only" />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted">Try:</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              disabled={disabled}
              onClick={() => {
                setUrl(ex.url);
                setLocalError(null);
              }}
              className="min-h-[32px] px-2.5 py-1 rounded-sm border border-border bg-bg text-fg font-mono hover:bg-surface-elevated transition-colors"
            >
              {ex.label}
            </button>
          ))}
        </div>
      </form>
    </article>
  );
}
