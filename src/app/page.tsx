'use client';

/**
 * Single-page shell for PreFlight AI. Owns the view state machine (home, history, analyzing,
 * report), streams analysis progress over SSE, and keeps the analysis history in local storage.
 */

import { useEffect, useRef, useState } from 'react';
import { AppSidebar, MobileNav, type AppView } from '@/components/AppNav';
import { HistoryList } from '@/components/HistoryList';
import { ProgressSteps } from '@/components/ProgressSteps';
import { RepoForm } from '@/components/RepoForm';
import { ReportView } from '@/components/ReportView';
import { readHistory, saveHistory } from '@/lib/history';
import type { HistoryEntry, ProgressEventPayload, Report } from '@/lib/schemas';
import { parseSseBuffer } from '@/lib/sse';

/**
 * Root client page. Renders the navigation chrome and swaps panels based on `view`. Analyses are
 * started through `startAnalysis`, which posts to `/api/analyze`, decodes the SSE stream through
 * {@link parseSseBuffer}, and aborts any in-flight request before starting a new one.
 */
export default function HomePage() {
  const [view, setView] = useState<AppView>('home');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [lastUrl, setLastUrl] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<ProgressEventPayload>({
    step: 'fetch',
    pct: 10,
    message: 'Starting analysis...',
  });
  const [report, setReport] = useState<Report | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setHistory(readHistory());
  }, []);

  /**
   * Starts an analysis for `repoUrl`, aborting any request already in flight. Progress events are
   * streamed into `progress`; on `result` the report is stored and persisted to history, on
   * `error` the server message is surfaced. Aborted runs silently return to the home view.
   *
   * @param repoUrl - Public GitHub repository URL to analyze.
   */
  async function startAnalysis(repoUrl: string) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLastUrl(repoUrl);
    setError(null);
    setProgress({ step: 'fetch', pct: 10, message: 'Connecting to PreFlight analyzer...' });
    setView('analyzing');

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoUrl }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => null)) as { message?: string } | null;
        throw new Error(errJson?.message ?? `Request failed with status ${res.status}`);
      }

      const reader = res.body?.getReader();
      if (!reader) {
        throw new Error('Unable to read analysis stream.');
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const parsed = parseSseBuffer(buffer);
        buffer = parsed.remainder;

        for (const { event, data } of parsed.events) {
          if (event === 'progress') {
            setProgress(data as ProgressEventPayload);
          } else if (event === 'result') {
            const parsedReport = data as Report;
            setReport(parsedReport);
            setHistory(saveHistory(parsedReport));
            setView('report');
          } else if (event === 'error') {
            const errPayload = data as { message?: string };
            throw new Error(errPayload.message ?? 'Analysis failed.');
          }
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setView('home');
        return;
      }
      setError(err instanceof Error ? err.message : 'Unexpected analysis error.');
      setView('home');
    }
  }

  /** Cancels the running analysis and navigates back to the home view. */
  function handleCancel() {
    abortRef.current?.abort();
    setView('home');
  }

  const pageTitle =
    view === 'analyzing'
      ? 'Analyzing'
      : view === 'report'
        ? 'Report'
        : view === 'history'
          ? 'History'
          : 'Analyze';

  return (
    <div className="min-h-screen flex bg-bg text-fg">
      <AppSidebar
        view={view}
        collapsed={sidebarCollapsed}
        hasReport={report !== null}
        onToggleCollapsed={() => setSidebarCollapsed((c) => !c)}
        onNavigate={setView}
      />

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 px-6 py-4 border-b border-border bg-bg">
          <h1 className="text-[18px] leading-6 font-semibold tracking-tight text-fg">
            {pageTitle}
          </h1>
          {report && view === 'report' && (
            <div className="flex items-center gap-2 font-mono text-xs text-muted">
              <span>
                {report.repo.owner}/{report.repo.name}
              </span>
              <span aria-hidden="true">/</span>
              <span>{report.repo.branch}</span>
            </div>
          )}
        </header>

        <main
          id="main-content"
          className={`flex-1 w-full max-w-[1200px] mx-auto px-6 pb-24 md:pb-12 flex flex-col ${
            view === 'home' ? 'py-12 items-center gap-12' : 'py-6 gap-6'
          }`}
        >
          {view === 'home' && (
            <>
              <section aria-labelledby="analyze-heading" className="w-full max-w-2xl">
                <RepoForm onSubmit={startAnalysis} externalError={error} />
              </section>
              <HistoryList entries={history} onSelectRepo={startAnalysis} />
            </>
          )}

          {view === 'history' && (
            <section className="w-full flex flex-col gap-6">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-lg font-semibold text-fg">Recent analyses</h2>
                <button
                  type="button"
                  onClick={() => setView('home')}
                  className="min-h-[40px] px-4 py-2 rounded border border-border text-sm font-medium text-fg hover:bg-surface-elevated"
                >
                  New analysis
                </button>
              </div>
              {history.length > 0 ? (
                <HistoryList entries={history} onSelectRepo={startAnalysis} />
              ) : (
                <p className="rounded border border-border bg-surface p-6 text-sm text-muted">
                  No repositories analyzed yet.
                </p>
              )}
            </section>
          )}

          {view === 'analyzing' && (
            <ProgressSteps repoUrl={lastUrl} progress={progress} onCancel={handleCancel} />
          )}

          {view === 'report' && report && (
            <ReportView
              report={report}
              history={history}
              onReanalyze={() => startAnalysis(lastUrl)}
              onReset={() => setView('home')}
            />
          )}
        </main>
      </div>

      <MobileNav view={view} hasReport={report !== null} onNavigate={setView} />
    </div>
  );
}
