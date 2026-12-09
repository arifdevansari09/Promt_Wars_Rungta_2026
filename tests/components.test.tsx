import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { CopyButton } from '@/components/CopyButton';
import { DimensionCard } from '@/components/DimensionCard';
import { ProgressSteps } from '@/components/ProgressSteps';
import { ReadinessChecklist } from '@/components/ReadinessChecklist';
import { ScoreRing } from '@/components/ScoreRing';
import { SeverityBadge } from '@/components/SeverityBadge';
import { TestsPanel } from '@/components/TestsPanel';
import { ThemeToggle } from '@/components/ThemeToggle';
import type {
  DimensionScore,
  ProgressStep,
  ReadinessCheck,
  Severity,
  SuggestedTest,
} from '@/lib/schemas';

const SUGGESTED_TESTS: SuggestedTest[] = [
  {
    file: 'src/lib/score.test.ts',
    framework: 'vitest',
    testCode: 'expect(score).toBe(100);',
    rationale: 'Covers the happy path',
  },
  {
    file: 'src/lib/cache.test.ts',
    framework: 'vitest',
    testCode: "expect(cache.get('k')).toBeNull();",
    rationale: 'Covers cache misses',
  },
];

const READINESS_CHECKS: ReadinessCheck[] = [
  { key: 'public', label: 'Public repository', passed: true, detail: 'Publicly accessible' },
  { key: 'tests', label: 'Test suite present', passed: false, detail: 'No test files found' },
  { key: 'readme', label: 'README present', passed: true, detail: 'README found' },
  { key: 'license', label: 'License present', passed: false, detail: 'No LICENSE file' },
];

const CODE_QUALITY: DimensionScore = {
  dimension: 'codeQuality',
  score: 88,
  staticScore: 88,
  aiScore: null,
  rationale: 'Consistent naming and small modules.',
  findingCount: 1,
};

const SECURITY: DimensionScore = {
  dimension: 'security',
  score: null,
  staticScore: null,
  aiScore: null,
  rationale: 'Security could not be evaluated.',
  findingCount: 0,
};

const SEVERITIES: Severity[] = ['critical', 'high', 'medium', 'low', 'info'];

describe('TestsPanel', () => {
  beforeEach(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  it('renders a card per suggested test with framework, rationale and copy action', () => {
    render(<TestsPanel tests={SUGGESTED_TESTS} />);

    expect(screen.getByRole('heading', { name: 'Suggested tests' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'src/lib/score.test.ts' })).toBeInTheDocument();
    expect(screen.getByText(/vitest — Covers the happy path/)).toBeInTheDocument();
    expect(screen.getByText('expect(score).toBe(100);')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Copy' })).toHaveLength(2);
  });

  it('renders an empty state when no suggestions exist', () => {
    render(<TestsPanel tests={[]} />);

    expect(screen.getByText(/no ai test suggestions were generated/i)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Suggested tests' })).not.toBeInTheDocument();
  });
});

describe('ReadinessChecklist', () => {
  it('renders passed and failed items with their labels, details and status pills', () => {
    render(<ReadinessChecklist checks={READINESS_CHECKS} />);

    expect(screen.getByRole('heading', { name: 'Readiness checklist' })).toBeInTheDocument();
    expect(screen.getByText('2 issues to fix')).toBeInTheDocument();
    expect(screen.getByText('2 of 4 passed')).toBeInTheDocument();

    expect(screen.getByText('Public repository')).toBeInTheDocument();
    expect(screen.getByText('Test suite present')).toBeInTheDocument();
    expect(screen.getByText('No test files found')).toBeInTheDocument();
    expect(screen.getAllByText('Pass')).toHaveLength(2);
    expect(screen.getAllByText('Fail')).toHaveLength(2);
  });

  it('uses the singular issue label when exactly one check fails', () => {
    render(<ReadinessChecklist checks={[READINESS_CHECKS[0]!, READINESS_CHECKS[1]!]} />);

    expect(screen.getByText('1 issue to fix')).toBeInTheDocument();
    expect(screen.getByText('1 of 2 passed')).toBeInTheDocument();
  });

  it('shows the ready banner when every check passes', () => {
    render(<ReadinessChecklist checks={[READINESS_CHECKS[0]!, READINESS_CHECKS[2]!]} />);

    expect(screen.getByText('Ready to submit')).toBeInTheDocument();
    expect(screen.getByText('2 of 2 passed')).toBeInTheDocument();
    expect(screen.queryByText('Fail')).not.toBeInTheDocument();
  });

  it('handles an empty checklist gracefully', () => {
    const { container } = render(<ReadinessChecklist checks={[]} />);

    expect(screen.getByText('Ready to submit')).toBeInTheDocument();
    expect(screen.getByText('0 of 0 passed')).toBeInTheDocument();
    expect(container.querySelectorAll('li')).toHaveLength(0);
  });
});

describe('ProgressSteps', () => {
  const baseProps = { repoUrl: 'acme/demo', onCancel: vi.fn() };

  it.each([
    ['fetch', 'Fetching repository'],
    ['analyze', 'Static analysis'],
    ['ai', 'AI review'],
    ['score', 'Scoring'],
  ] as Array<[ProgressStep, string]>)('marks the %s step as current', (step, label) => {
    render(
      <ProgressSteps
        {...baseProps}
        progress={{ step, pct: 40, message: `${label} in progress` }}
      />,
    );

    const row = screen.getByText(label).closest('li');
    expect(row).toHaveAttribute('aria-current', 'step');
    expect(screen.getByRole('status')).toHaveTextContent(`${label} in progress`);
    expect(screen.getByText('acme/demo')).toBeInTheDocument();
    expect(screen.getByText('40%')).toBeInTheDocument();
  });

  it('marks all steps complete when the done step arrives', () => {
    render(
      <ProgressSteps
        {...baseProps}
        progress={{ step: 'done', pct: 100, message: 'Analysis complete' }}
      />,
    );

    expect(screen.getByRole('list', { name: 'Analysis progress' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(screen.getByText('Scoring').closest('li')).not.toHaveAttribute('aria-current');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('calls onCancel when the cancel button is clicked', () => {
    const onCancel = vi.fn();
    render(
      <ProgressSteps
        repoUrl="acme/demo"
        progress={{ step: 'analyze', pct: 20, message: 'Working' }}
        onCancel={onCancel}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('ScoreRing', () => {
  it('renders the score, grade and overall label', () => {
    render(<ScoreRing score={84} grade="B" previousScore={null} />);

    expect(screen.getByText('84')).toBeInTheDocument();
    expect(screen.getByText('Grade B')).toBeInTheDocument();
    expect(screen.getByText('Overall score')).toBeInTheDocument();
  });

  it('shows a positive delta when the score improved', () => {
    render(<ScoreRing score={84} grade="B" previousScore={80} />);

    expect(screen.getByText('+4')).toBeInTheDocument();
  });

  it('shows a negative delta when the score dropped', () => {
    render(<ScoreRing score={70} grade="C" previousScore={80} />);

    expect(screen.getByText('-10')).toBeInTheDocument();
  });

  it('omits the delta chip and tolerates a zero score without prior run', () => {
    render(<ScoreRing score={0} grade="F" previousScore={null} />);

    expect(screen.getByText('0')).toBeInTheDocument();
    expect(screen.getByText('Grade F')).toBeInTheDocument();
    expect(screen.queryByText(/^\+\d/)).not.toBeInTheDocument();
  });
});

describe('ThemeToggle', () => {
  beforeEach(() => {
    document.documentElement.classList.remove('dark');
    window.localStorage.clear();
  });

  afterEach(() => {
    document.documentElement.classList.remove('dark');
  });

  it('toggles the dark class and persists the choice on click', () => {
    render(<ThemeToggle />);

    const button = screen.getByRole('button', { name: 'Switch to dark theme' });
    expect(screen.getByText('Dark theme')).toBeInTheDocument();
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    fireEvent.click(button);

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem('preflight:theme')).toBe('dark');
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeInTheDocument();
  });

  it('reflects a pre-applied dark theme on mount and switches to light', () => {
    document.documentElement.classList.add('dark');
    render(<ThemeToggle />);

    const button = screen.getByRole('button', { name: 'Switch to light theme' });
    expect(screen.getByText('Light theme')).toBeInTheDocument();
    fireEvent.click(button);

    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(window.localStorage.getItem('preflight:theme')).toBe('light');
  });

  it('still toggles the theme when storage writes fail', () => {
    const setItem = vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new Error('storage unavailable');
    });
    render(<ThemeToggle />);

    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }));

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    setItem.mockRestore();
  });

  it('hides the visible label but keeps the accessible name when collapsed', () => {
    render(<ThemeToggle collapsed />);

    expect(screen.queryByText(/theme$/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Switch to dark theme' })).toBeInTheDocument();
  });
});

describe('CopyButton', () => {
  beforeEach(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    delete (document as unknown as { execCommand?: unknown }).execCommand;
  });

  it('writes to the clipboard and shows the copied state', async () => {
    vi.useFakeTimers();
    render(<CopyButton text="npm test" label="Copy" />);

    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    await act(async () => {
      await Promise.resolve();
    });

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('npm test');
    expect(screen.getByText('Copied')).toBeInTheDocument();
    expect(screen.getByText('Copy copied to clipboard')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.queryByText('Copied')).not.toBeInTheDocument();
  });

  it('supports a custom copied label and primary variant', async () => {
    vi.useFakeTimers();
    render(<CopyButton text="export" label="Export" copiedLabel="Exported!" variant="primary" />);

    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('Exported!')).toBeInTheDocument();
  });

  it('falls back to execCommand when the clipboard API is unavailable', async () => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
    const execCommand = vi.fn().mockReturnValue(true);
    (document as unknown as { execCommand: () => boolean }).execCommand = execCommand;

    render(<CopyButton text="fallback" label="Copy" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));

    expect(execCommand).toHaveBeenCalledWith('copy');
    expect(await screen.findByText('Copied')).toBeInTheDocument();
  });

  it('keeps the idle label when the clipboard write rejects', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });

    render(<CopyButton text="blocked" label="Copy" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));

    expect(writeText).toHaveBeenCalledWith('blocked');
    expect(await screen.findByRole('button', { name: 'Copy' })).toBeInTheDocument();
    expect(screen.queryByText('Copied')).not.toBeInTheDocument();
  });
});

describe('DimensionCard', () => {
  it('invokes onSelect with the dimension when clicked', () => {
    const onSelect = vi.fn();
    render(<DimensionCard item={CODE_QUALITY} onSelect={onSelect} />);

    expect(screen.getByText('Code Quality')).toBeInTheDocument();
    expect(screen.getByText('1 finding')).toBeInTheDocument();
    expect(screen.getByText('88')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /code quality/i }));
    expect(onSelect).toHaveBeenCalledWith('codeQuality');
  });

  it('renders N/A for a non-applicable dimension', () => {
    const onSelect = vi.fn();
    render(<DimensionCard item={SECURITY} onSelect={onSelect} />);

    expect(screen.getByText('Security')).toBeInTheDocument();
    expect(screen.getByText('0 findings')).toBeInTheDocument();
    expect(screen.getByText('N/A')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /security/i }));
    expect(onSelect).toHaveBeenCalledWith('security');
  });
});

describe('SeverityBadge', () => {
  it.each(SEVERITIES)('renders the %s text label', (severity) => {
    render(<SeverityBadge severity={severity} />);

    expect(screen.getByText(severity.toUpperCase())).toBeInTheDocument();
  });
});
