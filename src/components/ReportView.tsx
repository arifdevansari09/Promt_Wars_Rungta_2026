'use client';

/**
 * Full report screen: repo header with export actions, overall score ring, dimension cards, and
 * a tabbed body (overview, findings, tests, readiness) with roving-tabindex keyboard navigation.
 */

import { useRef, useState, type KeyboardEvent } from 'react';
import { getPreviousScore } from '@/lib/history';
import { reportToMarkdown } from '@/lib/markdown';
import type { Dimension, HistoryEntry, Report } from '@/lib/schemas';
import { DimensionCard } from './DimensionCard';
import { FindingsList } from './FindingsList';
import { OverviewPanel } from './OverviewPanel';
import { ReadinessChecklist } from './ReadinessChecklist';
import { ReportHeader } from './ReportHeader';
import { ScoreRing } from './ScoreRing';
import { TestsPanel } from './TestsPanel';

/** Identifiers of the four report tabs, in display order. */
type TabKey = 'overview' | 'findings' | 'tests' | 'readiness';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'overview', label: 'Overview' },
  { key: 'findings', label: 'Findings' },
  { key: 'tests', label: 'Tests' },
  { key: 'readiness', label: 'Readiness' },
];

interface ReportViewProps {
  report: Report;
  /** Prior entries, used to compute the score delta shown in the ring. */
  history: HistoryEntry[];
  onReanalyze: () => void;
  onReset: () => void;
}

/**
 * Renders a completed report. Selecting a dimension card switches to the findings tab with that
 * dimension preselected; the tab list uses arrow keys, Home, and End for focus movement.
 *
 * @param props - Report data, history for the delta, and re-analyze/reset callbacks.
 */
export function ReportView({ report, history, onReanalyze, onReset }: ReportViewProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [findingsDimFilter, setFindingsDimFilter] = useState<Dimension | 'all'>('all');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const repoFullName = `${report.repo.owner}/${report.repo.name}`;
  const previousScore = getPreviousScore(history, repoFullName, report.analyzedAt);
  const markdownText = reportToMarkdown(report);

  /**
   * Implements the ARIA tabs keyboard pattern: Left/Right wrap around, Home/End jump to the
   * edges. Only the active tab is in the tab order, so focus is moved manually on selection.
   *
   * @param e - Key event from a tab button.
   * @param index - Index of the focused tab.
   */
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

  /** Preselects a dimension in the findings tab and switches to it. */
  function handleSelectDimension(dimension: Dimension) {
    setFindingsDimFilter(dimension);
    setActiveTab('findings');
  }

  return (
    <div className="flex flex-col gap-6">
      <ReportHeader
        report={report}
        markdownText={markdownText}
        onReanalyze={onReanalyze}
        onReset={onReset}
      />

      {/* Score Ring + 3x2 Metric Grid */}
      <section
        aria-label="Quality scores"
        className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
      >
        <ScoreRing score={report.overall} grade={report.grade} previousScore={previousScore} />

        <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {report.dimensions.map((dim) => (
            <DimensionCard key={dim.dimension} item={dim} onSelect={handleSelectDimension} />
          ))}
        </div>
      </section>

      {/* Horizontal Underline Tabs */}
      <section className="flex flex-col gap-6">
        <div
          role="tablist"
          aria-label="Report sections"
          className="flex items-center gap-6 border-b border-border overflow-x-auto"
        >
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
                  selected ? 'border-fg text-fg' : 'border-transparent text-muted hover:text-fg'
                }`}
              >
                {tab.label}
                {suffix}
              </button>
            );
          })}
        </div>

        {activeTab === 'overview' && <OverviewPanel report={report} />}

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
