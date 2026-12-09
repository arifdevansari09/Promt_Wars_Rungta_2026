'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { getPreviousScore } from '@/lib/history';
import { reportToMarkdown } from '@/lib/markdown';
import { DIMENSION_LABELS } from '@/lib/prompts';
import type { Dimension, HistoryEntry, Report } from '@/lib/schemas';
import { CopyButton } from './CopyButton';
import { DimensionCard } from './DimensionCard';
import { FindingsList } from './FindingsList';
import { DownloadIcon, RefreshCwIcon } from './Icons';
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

  const maxFindings = Math.max(1, ...report.dimensions.map((d) => d.findingCount));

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
    <div className="flex flex-col gap-6">
      {/* Header Row */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-border">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-2xl leading-8 font-semibold font-mono text-fg">
              {repoFullName}
            </span>
            <span className="px-2 py-0.5 rounded-sm border border-border bg-surface font-mono text-xs text-muted">
              {report.repo.branch}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
            <span className="font-mono">commit {report.repo.sha.slice(0, 7)}</span>
            <span className="tabular-nums">
              {report.filesAnalyzed} files analyzed · {report.repo.sizeKb} KB
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded bg-transparent border border-border text-fg text-sm font-medium hover:bg-surface-elevated"
          >
            New repo
          </button>
          <button
            type="button"
            onClick={handleDownloadJson}
            className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded bg-transparent border border-border text-fg text-sm font-medium hover:bg-surface-elevated"
          >
            <DownloadIcon className="w-4 h-4" />
            <span>Download JSON</span>
          </button>
          <CopyButton text={markdownText} label="Copy Markdown" />
          <button
            type="button"
            onClick={onReanalyze}
            className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded bg-accent text-accent-fg text-sm font-medium hover:opacity-90"
          >
            <RefreshCwIcon className="w-4 h-4" />
            <span>Re-analyze</span>
          </button>
        </div>
      </section>

      {report.warnings.length > 0 && (
        <div role="status" className="rounded border border-border-strong bg-surface-elevated p-4 text-sm text-fg space-y-1">
          <div className="font-semibold">Notices</div>
          <ul className="list-disc pl-5 text-xs text-muted space-y-1">
            {report.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Score Ring + 3x2 Metric Grid */}
      <section aria-label="Quality scores" className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <ScoreRing score={report.overall} grade={report.grade} previousScore={previousScore} />

        <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {report.dimensions.map((dim) => (
            <DimensionCard key={dim.dimension} item={dim} onSelect={handleSelectDimension} />
          ))}
        </div>
      </section>

      {/* Horizontal Underline Tabs */}
      <section className="flex flex-col gap-6">
        <div role="tablist" aria-label="Report sections" className="flex items-center gap-6 border-b border-border overflow-x-auto">
          {TABS.map((tab, idx) => {
            const selected = activeTab === tab.key;
            const suffix =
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
                className={`min-h-[40px] pb-2 border-b-2 text-sm font-medium whitespace-nowrap transition-colors ${
                  selected
                    ? 'border-fg text-fg'
                    : 'border-transparent text-muted hover:text-fg'
                }`}
              >
                {tab.label}
                {suffix}
              </button>
            );
          })}
        </div>

        {activeTab === 'overview' && (
          <div id="panel-overview" role="tabpanel" aria-labelledby="tab-overview" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 flex flex-col gap-6">
              <article className="p-6 rounded bg-surface border border-border flex flex-col gap-2">
                <h3 className="text-sm font-semibold text-fg">AI summary</h3>
                <p className="text-sm leading-relaxed text-muted max-w-prose">{report.summary}</p>
              </article>

              {report.topFixes.length > 0 && (
                <article className="p-6 rounded bg-surface border border-border flex flex-col gap-4">
                  <h3 className="text-sm font-semibold text-fg">Top fixes</h3>
                  <ol className="flex flex-col gap-4">
                    {report.topFixes.map((fix, idx) => (
                      <li key={idx} className="flex items-start gap-4">
                        <span className="w-6 h-6 rounded-sm border border-border flex items-center justify-center shrink-0 font-mono text-xs tabular-nums text-fg">
                          {idx + 1}
                        </span>
                        <span className="text-sm text-fg pt-0.5">{fix}</span>
                      </li>
                    ))}
                  </ol>
                </article>
              )}
            </div>

            <article className="lg:col-span-5 p-6 rounded bg-surface border border-border flex flex-col gap-4">
              <header className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-fg">Findings by dimension</h3>
                <span className="text-xs font-medium tabular-nums text-muted">
                  {report.findings.length} total
                </span>
              </header>

              <div className="flex flex-col gap-4 pt-2">
                {report.dimensions.map((dim) => {
                  const isNa = dim.score === null;
                  const widthPct = isNa ? 0 : Math.round((dim.findingCount / maxFindings) * 100);
                  return (
                    <div key={dim.dimension} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between">
                        <span className={`text-[13px] ${isNa ? 'text-muted' : 'text-fg'}`}>
                          {DIMENSION_LABELS[dim.dimension]}
                        </span>
                        <span className="font-mono text-xs tabular-nums text-muted">
                          {isNa ? 'N/A' : dim.findingCount}
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-sm bg-border overflow-hidden">
                        {!isNa && (
                          <div
                            className="h-full bg-fg rounded-sm"
                            style={{ width: `${widthPct}%` }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>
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
    </div>
  );
}
