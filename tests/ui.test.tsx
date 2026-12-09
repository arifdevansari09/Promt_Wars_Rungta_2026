import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import HomePage from '@/app/page';
import { FindingsList } from '@/components/FindingsList';
import { RepoForm } from '@/components/RepoForm';
import { ReportView } from '@/components/ReportView';
import type { Finding, Report } from '@/lib/schemas';

const SAMPLE_FINDINGS: Finding[] = [
  {
    id: 'SEC001:src/a.ts:1',
    ruleId: 'SEC001',
    dimension: 'security',
    severity: 'critical',
    title: 'Hardcoded AWS key',
    file: 'src/a.ts',
    line: 1,
    evidence: 'AKIA****',
    explanation: 'Key exposed',
    fixHint: 'Use env var',
    source: 'static',
    fixPrompt: 'Fix SEC001',
  },
  {
    id: 'CQ006:src/b.ts:5',
    ruleId: 'CQ006',
    dimension: 'codeQuality',
    severity: 'low',
    title: 'Debug console.log',
    file: 'src/b.ts',
    line: 5,
    evidence: 'console.log(',
    explanation: 'Debug log',
    fixHint: 'Remove log',
    source: 'static',
    fixPrompt: 'Fix CQ006',
  },
];

const SAMPLE_REPORT: Report = {
  repo: {
    owner: 'acme',
    name: 'demo',
    branch: 'main',
    sha: 'abc1234',
    sizeKb: 50,
    branchCount: 1,
    language: 'TypeScript',
  },
  analyzedAt: '2026-12-09T11:00:00.000Z',
  filesAnalyzed: 4,
  filesSkipped: 0,
  overall: 84,
  grade: 'B',
  dimensions: [
    {
      dimension: 'codeQuality',
      score: 88,
      staticScore: 88,
      aiScore: null,
      rationale: 'Good',
      findingCount: 1,
    },
    {
      dimension: 'security',
      score: 75,
      staticScore: 75,
      aiScore: null,
      rationale: '1 critical',
      findingCount: 1,
    },
  ],
  findings: SAMPLE_FINDINGS,
  readiness: [
    { key: 'public', label: 'Public repository', passed: true, detail: 'Public' },
  ],
  suggestedTests: [
    {
      file: 'src/a.ts',
      framework: 'vitest',
      testCode: 'expect(true).toBe(true);',
      rationale: 'Basic test',
    },
  ],
  summary: 'Solid project.',
  topFixes: ['Remove hardcoded key'],
  aiStatus: 'ok',
  warnings: [],
};

describe('UI components and accessibility', () => {
  it('validates RepoForm URL input', () => {
    const onSubmit = vi.fn();
    render(<RepoForm onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText(/github repository url/i), {
      target: { value: 'https://evil.com/a/b' },
    });
    fireEvent.click(screen.getByRole('button', { name: /analyze/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/github\.com/i);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('filters FindingsList by severity and opens drawer', () => {
    render(<FindingsList findings={SAMPLE_FINDINGS} />);
    fireEvent.click(screen.getByRole('button', { name: 'critical' }));
    expect(screen.getByText('Hardcoded AWS key')).toBeInTheDocument();
    expect(screen.queryByText('Debug console.log')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('supports keyboard arrow navigation on ReportView tabs', () => {
    render(
      <ReportView
        report={SAMPLE_REPORT}
        history={[]}
        onReanalyze={vi.fn()}
        onReset={vi.fn()}
      />,
    );
    const overviewTab = screen.getByRole('tab', { name: 'Overview' });
    overviewTab.focus();
    fireEvent.keyDown(overviewTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Findings/i })).toHaveAttribute('aria-selected', 'true');
  });

  it('opens the History view from navigation', () => {
    window.localStorage.setItem(
      'preflight:history:v1',
      JSON.stringify([
        {
          repo: 'acme/demo',
          sha: 'abc1234',
          overall: 84,
          grade: 'B',
          timestamp: '2026-12-09T11:00:00.000Z',
        },
      ]),
    );
    render(<HomePage />);

    fireEvent.click(screen.getAllByRole('button', { name: 'History' })[0]!);
    expect(screen.getByRole('heading', { name: 'History' })).toBeInTheDocument();
    expect(screen.getByText('acme/demo')).toBeInTheDocument();
  });

  it('has zero axe accessibility violations on HomePage', async () => {
    const { container } = render(<HomePage />);
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('has zero axe accessibility violations on ReportView', async () => {
    const { container } = render(
      <ReportView
        report={SAMPLE_REPORT}
        history={[]}
        onReanalyze={vi.fn()}
        onReset={vi.fn()}
      />,
    );
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});
