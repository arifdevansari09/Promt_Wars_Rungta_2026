'use client';

import { useEffect, useRef, useState } from 'react';
import { HistoryList } from '@/components/HistoryList';
import {
  FileBarChartIcon,
  HistoryIcon,
  PanelLeftIcon,
  ScanSearchIcon,
  TerminalIcon,
} from '@/components/Icons';
import { ProgressSteps } from '@/components/ProgressSteps';
import { RepoForm } from '@/components/RepoForm';
import { ReportView } from '@/components/ReportView';
import { ThemeToggle } from '@/components/ThemeToggle';
import { readHistory, saveHistory } from '@/lib/history';
import type { HistoryEntry, ProgressEventPayload, Report } from '@/lib/schemas';

type ViewState = 'home' | 'history' | 'analyzing' | 'report';

export default function HomePage() {
  const [view, setView] = useState<ViewState>('home');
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

        const frames = buffer.split('\n\n');
        buffer = frames.pop() ?? '';

        for (const frame of frames) {
          const lines = frame.split('\n');
          const eventLine = lines.find((l) => l.startsWith('event:'));
          const dataLine = lines.find((l) => l.startsWith('data:'));
          if (!eventLine || !dataLine) continue;

          const eventName = eventLine.slice(6).trim();
          const dataText = dataLine.slice(5).trim();
          const payload = JSON.parse(dataText) as unknown;

          if (eventName === 'progress') {
            setProgress(payload as ProgressEventPayload);
          } else if (eventName === 'result') {
            const parsedReport = payload as Report;
            setReport(parsedReport);
            setHistory(saveHistory(parsedReport));
            setView('report');
          } else if (eventName === 'error') {
            const errPayload = payload as { message?: string };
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
      {/* Left Collapsible Sidebar (240px / 64px) */}
      <aside
        className={`hidden md:flex flex-col justify-between shrink-0 min-h-screen border-r border-border bg-surface transition-all ${
          sidebarCollapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div className="flex flex-col gap-6 p-4">
          <div className="flex items-center justify-between gap-2 px-2 py-1">
            <div className="flex items-center gap-2 min-w-0">
              <TerminalIcon className="w-4 h-4 shrink-0 text-fg" />
              {!sidebarCollapsed && (
                <span className="text-sm font-semibold text-fg truncate">PreFlight AI</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label="Toggle sidebar"
              className="p-1.5 rounded text-muted hover:text-fg hover:bg-surface-elevated"
            >
              <PanelLeftIcon className="w-4 h-4" />
            </button>
          </div>

          <nav aria-label="Primary navigation" className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => setView('home')}
              aria-current={view === 'home' ? 'page' : undefined}
              className={`min-h-[40px] flex items-center gap-2.5 px-2.5 py-2 rounded text-sm font-medium transition-colors ${
                view === 'home'
                  ? 'bg-surface-elevated border border-border text-fg'
                  : 'text-muted hover:text-fg hover:bg-surface-elevated'
              }`}
            >
              <ScanSearchIcon className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && <span>Analyze</span>}
            </button>

            <button
              type="button"
              disabled={!report}
              onClick={() => report && setView('report')}
              aria-current={view === 'report' ? 'page' : undefined}
              className={`min-h-[40px] flex items-center gap-2.5 px-2.5 py-2 rounded text-sm font-medium transition-colors disabled:opacity-40 ${
                view === 'report'
                  ? 'bg-surface-elevated border border-border text-fg'
                  : 'text-muted hover:text-fg hover:bg-surface-elevated'
              }`}
            >
              <FileBarChartIcon className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && <span>Report</span>}
            </button>

            <button
              type="button"
              onClick={() => setView('history')}
              aria-current={view === 'history' ? 'page' : undefined}
              className={`min-h-[40px] flex items-center gap-2.5 px-2.5 py-2 rounded text-sm font-medium transition-colors ${
                view === 'history'
                  ? 'bg-surface-elevated border border-border text-fg'
                  : 'text-muted hover:text-fg hover:bg-surface-elevated'
              }`}
            >
              <HistoryIcon className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && <span>History</span>}
            </button>
          </nav>
        </div>

        <div className="p-4 border-t border-border">
          <ThemeToggle collapsed={sidebarCollapsed} />
        </div>
      </aside>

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

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-border bg-surface py-2"
      >
        <button
          type="button"
          onClick={() => setView('home')}
          className={`flex flex-col items-center gap-1 text-xs font-medium ${
            view !== 'report' ? 'text-fg' : 'text-muted'
          }`}
        >
          <ScanSearchIcon className="w-4 h-4" />
          <span>Analyze</span>
        </button>
        <button
          type="button"
          disabled={!report}
          onClick={() => report && setView('report')}
          className={`flex flex-col items-center gap-1 text-xs font-medium disabled:opacity-40 ${
            view === 'report' ? 'text-fg' : 'text-muted'
          }`}
        >
          <FileBarChartIcon className="w-4 h-4" />
          <span>Report</span>
        </button>
        <button
          type="button"
          onClick={() => setView('history')}
          className={`flex flex-col items-center gap-1 text-xs font-medium ${
            view === 'history' ? 'text-fg' : 'text-muted'
          }`}
        >
          <HistoryIcon className="w-4 h-4" />
          <span>History</span>
        </button>
      </nav>
    </div>
  );
}
