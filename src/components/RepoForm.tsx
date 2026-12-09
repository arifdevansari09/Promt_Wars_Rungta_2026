'use client';

import { useState, type FormEvent } from 'react';

interface RepoFormProps {
  onSubmit: (repoUrl: string) => void;
  disabled?: boolean;
  externalError?: string | null;
}

const EXAMPLES = [
  { label: 'vercel/next.js', url: 'https://github.com/vercel/next.js' },
  { label: 'pallets/flask', url: 'https://github.com/pallets/flask' },
];

export function RepoForm({ onSubmit, disabled = false, externalError = null }: RepoFormProps) {
  const [url, setUrl] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const errorMessage = localError ?? externalError;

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
        setLocalError('Include both owner and repository name (e.g. https://github.com/owner/repo).');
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
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div>
        <label htmlFor="repo-url-input" className="block text-sm font-medium text-fg mb-2">
          GitHub repository URL
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="repo-url-input"
            name="repoUrl"
            type="url"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (localError) setLocalError(null);
            }}
            placeholder="https://github.com/owner/repository"
            aria-describedby="repo-url-help repo-url-error"
            aria-invalid={Boolean(errorMessage)}
            disabled={disabled}
            className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-xl border border-border bg-surface text-fg placeholder:text-muted text-sm"
          />
          <button
            type="submit"
            disabled={disabled}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-accent text-accent-fg font-semibold text-sm hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            Analyze
          </button>
        </div>
        <p id="repo-url-help" className="mt-2 text-xs text-muted">
          Public repositories only. Accepts standard URLs, .git suffix, or /tree/branch links.
        </p>
        {errorMessage ? (
          <p id="repo-url-error" role="alert" className="mt-2 text-sm font-medium text-fg">
            Error: {errorMessage}
          </p>
        ) : (
          <span id="repo-url-error" className="sr-only" />
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted">Examples:</span>
        {EXAMPLES.map((ex) => (
          <button
            key={ex.label}
            type="button"
            disabled={disabled}
            onClick={() => {
              setUrl(ex.url);
              setLocalError(null);
            }}
            className="min-h-[36px] px-3 py-1 rounded-lg border border-border bg-surface text-fg hover:border-border-strong transition-colors"
          >
            {ex.label}
          </button>
        ))}
      </div>
    </form>
  );
}
