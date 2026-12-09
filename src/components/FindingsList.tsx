'use client';

/**
 * Filterable findings table: dimension select, severity toggle group, and free-text search over
 * title, rule id, and file. Clicking a row or its Details button opens the finding drawer.
 */

import { useMemo, useState } from 'react';
import { DIMENSION_LABELS } from '@/lib/prompts';
import type { Dimension, Finding, Severity } from '@/lib/schemas';
import { FindingDrawer } from './FindingDrawer';
import { SearchIcon } from './Icons';
import { SeverityBadge, SeverityShape } from './SeverityBadge';

interface FindingsListProps {
  findings: Finding[];
  /** Dimension preselected by the score cards; remount via `key` to apply a new value. */
  initialDimension?: Dimension | 'all';
}

const SEVERITIES: Array<Severity | 'all'> = ['all', 'critical', 'high', 'medium', 'low', 'info'];

/**
 * Renders the findings table and its filters. Filtering is memoized and purely client-side.
 *
 * @param props - Findings to display and the initial dimension filter.
 */
export function FindingsList({ findings, initialDimension = 'all' }: FindingsListProps) {
  const [dimensionFilter, setDimensionFilter] = useState<Dimension | 'all'>(initialDimension);
  const [severityFilter, setSeverityFilter] = useState<Severity | 'all'>('all');
  const [query, setQuery] = useState('');
  const [selectedFinding, setSelectedFinding] = useState<Finding | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return findings.filter((f) => {
      if (dimensionFilter !== 'all' && f.dimension !== dimensionFilter) return false;
      if (severityFilter !== 'all' && f.severity !== severityFilter) return false;
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        f.ruleId.toLowerCase().includes(q) ||
        (f.file ?? '').toLowerCase().includes(q)
      );
    });
  }, [findings, dimensionFilter, severityFilter, query]);

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-label="Filter findings"
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by dimension"
            value={dimensionFilter}
            onChange={(e) => setDimensionFilter(e.target.value as Dimension | 'all')}
            className="min-h-[40px] px-4 py-2 rounded bg-surface border border-border text-fg text-[13px]"
          >
            <option value="all">All dimensions</option>
            {Object.entries(DIMENSION_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter by severity"
          >
            {SEVERITIES.map((sev) => {
              const active = severityFilter === sev;
              return (
                <button
                  key={sev}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSeverityFilter(sev)}
                  className={`min-h-[32px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border text-xs uppercase font-medium transition-colors ${
                    active
                      ? 'bg-accent text-accent-fg border-accent'
                      : 'bg-surface text-fg border-border hover:bg-surface-elevated'
                  }`}
                >
                  {sev !== 'all' && (
                    <SeverityShape severity={sev} className="w-2.5 h-2.5 shrink-0" />
                  )}
                  <span>{sev}</span>
                </button>
              );
            })}
          </div>
        </div>

        <label className="relative flex items-center w-full lg:w-64">
          <span className="sr-only">Search findings</span>
          <span
            aria-hidden="true"
            className="absolute left-3 text-muted pointer-events-none flex items-center"
          >
            <SearchIcon className="w-4 h-4" />
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search findings..."
            className="w-full min-h-[40px] pl-9 pr-4 py-2 rounded bg-bg dark:bg-surface-elevated border border-border text-fg placeholder:text-disabled text-[13px]"
          />
        </label>
      </section>

      {filtered.length === 0 ? (
        <div className="rounded border border-border bg-surface p-8 text-center text-sm text-muted">
          No findings match the current filters.
        </div>
      ) : (
        <section className="rounded border border-border bg-surface overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="border-b border-border bg-bg">
              <tr>
                <th scope="col" className="px-4 py-2.5 text-xs font-medium text-muted">
                  Severity
                </th>
                <th scope="col" className="px-4 py-2.5 text-xs font-medium text-muted">
                  Title
                </th>
                <th scope="col" className="px-4 py-2.5 text-xs font-medium text-muted">
                  Dimension
                </th>
                <th scope="col" className="px-4 py-2.5 text-xs font-medium text-muted">
                  File:Line
                </th>
                <th scope="col" className="px-4 py-2.5 text-xs font-medium text-muted text-right">
                  Details
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((finding) => {
                const loc = finding.file
                  ? finding.line
                    ? `${finding.file}:${finding.line}`
                    : finding.file
                  : 'Repository';
                const isSelected = selectedFinding?.id === finding.id;
                return (
                  <tr
                    key={finding.id}
                    aria-selected={isSelected}
                    onClick={() => setSelectedFinding(finding)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-surface-elevated' : 'hover:bg-surface-elevated'
                    }`}
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      <SeverityBadge severity={finding.severity} />
                    </td>
                    <td className="px-4 py-3 text-sm text-fg">{finding.title}</td>
                    <td className="px-4 py-3 text-[13px] text-muted whitespace-nowrap">
                      {DIMENSION_LABELS[finding.dimension]}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted whitespace-nowrap">
                      {loc}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedFinding(finding);
                        }}
                        className="min-h-[32px] px-3 py-1 rounded border border-border bg-bg text-xs font-medium text-fg hover:bg-surface-elevated"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      <FindingDrawer finding={selectedFinding} onClose={() => setSelectedFinding(null)} />
    </div>
  );
}
