'use client';

import { useEffect, useRef, useState } from 'react';
import { HistoryList } from '@/components/HistoryList';
import { ProgressSteps } from '@/components/ProgressSteps';
import { RepoForm } from '@/components/RepoForm';
import { ReportView } from '@/components/ReportView';
import { ThemeToggle } from '@/components/ThemeToggle';
import { readHistory, saveHistory } from '@/lib/history';
import type { HistoryEntry, ProgressEventPayload, Report } from '@/lib/schemas';

type ViewState = 'home' | 'analyzing' | 'report';

export default function HomePage() {
  const [view, setView] = useState<ViewState>('home');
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

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto max-w-[1100px] px-4 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-block w-3 h-3 rounded-sm bg-fg" aria-hidden="true" />
            <span className="text-lg font-semibold tracking-tight text-fg">PreFlight AI</span>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main id="main-content" className="flex-1 mx-auto w-full max-w-[1100px] px-4 py-10 space-y-8">
        {view === 'home' && (
          <div className="space-y-8">
            <div className="space-y-2 max-w-2xl">
              <h1 className="text-3xl font-semibold tracking-tight text-fg">
                Audit your repo before the judges do
              </h1>
              <p className="text-sm text-muted">
                Static analysis and Gemini AI review across Code Quality, Security, Efficiency,
                Testing, Accessibility, and Submission Readiness.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface p-6">
              <RepoForm onSubmit={startAnalysis} externalError={error} />
            </div>

            <HistoryList entries={history} onSelectRepo={startAnalysis} />
          </div>
        )}

        {view === 'analyzing' && <ProgressSteps progress={progress} onCancel={handleCancel} />}

        {view === 'report' && report && (
          <>
            <h1 className="sr-only">
              Analysis Report for {report.repo.owner}/{report.repo.name}
            </h1>
            <ReportView
              report={report}
              history={history}
              onReanalyze={() => startAnalysis(lastUrl)}
              onReset={() => setView('home')}
            />
          </>
        )}
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto max-w-[1100px] px-4 py-4 text-xs text-muted flex flex-wrap justify-between gap-2">
          <span>PreFlight AI — Public repository quality &amp; readiness auditor</span>
          <span>Built with Google Antigravity and Gemini API</span>
        </div>
      </footer>
    </div>
  );
}
