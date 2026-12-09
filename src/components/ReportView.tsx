'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { getPreviousScore } from '@/lib/history';
import { reportToMarkdown } from '@/lib/markdown';
import type { Dimension, HistoryEntry, Report } from '@/lib/schemas';
import { CopyButton } from './CopyButton';
import { DimensionCard } from './DimensionCard';
import { FindingsList } from './FindingsList';
import { ReadinessChecklist } from './ReadinessChecklist';
import { ScoreRing } from './ScoreRing';
import { TestsPanel } from './TestsPanel';

type TabKey = 'overview' | 'findings' | 'tests' | 'readiness';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'overview', label: 'Overview' },
  { key: 'findings', label: 'Findings' },
  { key: 'tests', label: 'Tests' },
  { key: 'readiness', label: 'Readiness' },
];

interface ReportViewProps {
  report: Report;
  history: HistoryEntry[];
  onReanalyze: () => void;
  onReset: () => void;
}

export function ReportView({ report, history, onReanalyze, onReset }: ReportViewProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [findingsDimFilter, setFindingsDimFilter] = useState<Dimension | 'all'>('all');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const repoFullName = `${report.repo.owner}/${report.repo.name}`;
  const previousScore = getPreviousScore(history, repoFullName, report.analyzedAt);
  const markdownText = reportToMarkdown(report);

  function handleDownloadJson() {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.repo.owner}-${report.repo.name}-preflight.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex = index;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = TABS.length - 1;
    else return;

    e.preventDefault();
    const nextTab = TABS[nextIndex];
    if (nextTab) {
      setActiveTab(nextTab.key);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function handleSelectDimension(dimension: Dimension) {
    setFindingsDimFilter(dimension);
    setActiveTab('findings');
  }

  return (
    <section aria-label="Analysis report" className="space-y-6">
      <div className="rounded-xl border border-border bg-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-xl font-semibold font-mono text-fg">{repoFullName}</h2>
            <span className="px-2 py-0.5 rounded border border-border text-xs font-mono text-muted">
              {report.repo.branch}@{report.repo.sha.slice(0, 7)}
            </span>
          </div>
          <p className="text-xs text-muted">
            {report.filesAnalyzed} files analyzed · {report.filesSkipped} skipped ·{' '}
            {report.repo.sizeKb} KB · {report.repo.branchCount} branch(es)
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onReset}
            className="min-h-[44px] px-3 py-2 rounded-lg border border-border bg-bg text-fg text-sm font-medium hover:border-border-strong"
          >
            New repo
          </button>
          <button
            type="button"
            onClick={onReanalyze}
            className="min-h-[44px] px-3 py-2 rounded-lg border border-border bg-bg text-fg text-sm font-medium hover:border-border-strong"
          >
            Re-analyze
          </button>
          <button
            type="button"
            onClick={handleDownloadJson}
            className="min-h-[44px] px-3 py-2 rounded-lg border border-border bg-bg text-fg text-sm font-medium hover:border-border-strong"
          >
            Download JSON
          </button>
          <CopyButton text={markdownText} label="Copy Markdown" />
        </div>
      </div>

      {report.warnings.length > 0 && (
        <div
          role="status"
          className="rounded-xl border border-border-strong bg-surface-elevated p-4 text-sm text-fg space-y-1"
        >
          <div className="font-semibold">Notices</div>
          <ul className="list-disc pl-5 text-xs text-muted space-y-1">
            {report.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <div
        role="tablist"
        aria-label="Report sections"
        className="flex gap-2 overflow-x-auto border-b border-border pb-2"
      >
        {TABS.map((tab, idx) => {
          const selected = activeTab === tab.key;
          const badge =
            tab.key === 'findings'
              ? ` (${report.findings.length})`
              : tab.key === 'tests'
                ? ` (${report.suggestedTests.length})`
                : '';
          return (
            <button
              key={tab.key}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`tab-${tab.key}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`panel-${tab.key}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveTab(tab.key)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap border transition-colors ${
                selected
                  ? 'bg-accent text-accent-fg border-accent'
                  : 'bg-surface text-fg border-border hover:border-border-strong'
              }`}
            >
              {tab.label}
              {badge}
            </button>
          );
        })}
      </div>

      {activeTab === 'overview' && (
        <div id="panel-overview" role="tabpanel" aria-labelledby="tab-overview" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-xl border border-border bg-surface p-6 flex items-center">
              <ScoreRing
                score={report.overall}
                grade={report.grade}
                previousScore={previousScore}
              />
            </div>

            <div className="rounded-xl border border-border bg-surface p-6 space-y-3">
              <h3 className="text-sm font-semibold text-fg">Executive Summary</h3>
              <p className="text-sm text-muted leading-relaxed">{report.summary}</p>
            </div>
          </div>

          {report.topFixes.length > 0 && (
            <div className="rounded-xl border border-border bg-surface p-6 space-y-3">
              <h3 className="text-sm font-semibold text-fg">Top 5 Priority Fixes</h3>
              <ol className="list-decimal pl-5 space-y-1.5 text-sm text-fg">
                {report.topFixes.map((fix, idx) => (
                  <li key={idx}>{fix}</li>
                ))}
              </ol>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {report.dimensions.map((dim) => (
              <DimensionCard key={dim.dimension} item={dim} onSelect={handleSelectDimension} />
            ))}
          </div>
        </div>
      )}

      {activeTab === 'findings' && (
        <div id="panel-findings" role="tabpanel" aria-labelledby="tab-findings">
          <FindingsList
            key={findingsDimFilter}
            findings={report.findings}
            initialDimension={findingsDimFilter}
          />
        </div>
      )}

      {activeTab === 'tests' && (
        <div id="panel-tests" role="tabpanel" aria-labelledby="tab-tests">
          <TestsPanel tests={report.suggestedTests} />
        </div>
      )}

      {activeTab === 'readiness' && (
        <div id="panel-readiness" role="tabpanel" aria-labelledby="tab-readiness">
          <ReadinessChecklist checks={report.readiness} />
        </div>
      )}
    </section>
  );
}
