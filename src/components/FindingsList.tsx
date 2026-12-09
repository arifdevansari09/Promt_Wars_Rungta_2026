'use client';

import { useMemo, useState } from 'react';
import { DIMENSION_LABELS } from '@/lib/prompts';
import type { Dimension, Finding, Severity } from '@/lib/schemas';
import { FindingDrawer } from './FindingDrawer';
import { SeverityBadge } from './SeverityBadge';

interface FindingsListProps {
  findings: Finding[];
  initialDimension?: Dimension | 'all';
}

const SEVERITIES: Array<Severity | 'all'> = ['all', 'critical', 'high', 'medium', 'low', 'info'];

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
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="filter-dimension" className="block text-xs font-medium text-muted mb-1">
              Dimension
            </label>
            <select
              id="filter-dimension"
              value={dimensionFilter}
              onChange={(e) => setDimensionFilter(e.target.value as Dimension | 'all')}
              className="w-full min-h-[44px] px-3 rounded-lg border border-border bg-bg text-fg text-sm"
            >
              <option value="all">All dimensions</option>
              {Object.entries(DIMENSION_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="filter-search" className="block text-xs font-medium text-muted mb-1">
              Search findings
            </label>
            <input
              id="filter-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by title, rule ID, or file..."
              className="w-full min-h-[44px] px-3 rounded-lg border border-border bg-bg text-fg text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by severity">
          {SEVERITIES.map((sev) => {
            const active = severityFilter === sev;
            return (
              <button
                key={sev}
                type="button"
                aria-pressed={active}
                onClick={() => setSeverityFilter(sev)}
                className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs uppercase font-medium transition-colors ${
                  active
                    ? 'bg-accent text-accent-fg border-accent'
                    : 'bg-bg text-fg border-border hover:border-border-strong'
                }`}
              >
                {sev}
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">
          No findings match the current filters.
        </div>
      ) : (
        <ul className="space-y-2">
          {filtered.map((finding) => {
            const loc = finding.file
              ? finding.line
                ? `${finding.file}:${finding.line}`
                : finding.file
              : 'Repository';
            return (
              <li
                key={finding.id}
                className="rounded-xl border border-border bg-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <SeverityBadge severity={finding.severity} />
                    <span className="text-xs font-mono text-muted">{finding.ruleId}</span>
                    <span className="text-xs text-muted">
                      {DIMENSION_LABELS[finding.dimension]}
                    </span>
                  </div>
                  <div className="font-medium text-sm text-fg">{finding.title}</div>
                  <div className="text-xs font-mono text-muted truncate">{loc}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFinding(finding)}
                  className="min-h-[44px] px-4 py-2 rounded-lg border border-border bg-bg text-fg text-sm font-medium hover:border-border-strong shrink-0"
                >
                  Details
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <FindingDrawer finding={selectedFinding} onClose={() => setSelectedFinding(null)} />
    </div>
  );
}
