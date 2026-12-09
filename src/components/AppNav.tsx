'use client';

/**
 * Navigation chrome for the single-page shell: a collapsible desktop sidebar and a fixed mobile
 * bottom bar. Both are presentational and driven by the active view; routing lives in the page.
 */

import {
  FileBarChartIcon,
  HistoryIcon,
  PanelLeftIcon,
  ScanSearchIcon,
  TerminalIcon,
} from './Icons';
import { ThemeToggle } from './ThemeToggle';

/** Top-level views the shell can display. */
export type AppView = 'home' | 'history' | 'analyzing' | 'report';

interface AppSidebarProps {
  view: AppView;
  /** Whether the sidebar is collapsed to its icon-only 64px width. */
  collapsed: boolean;
  /** Enables the Report entry once an analysis result exists. */
  hasReport: boolean;
  onToggleCollapsed: () => void;
  onNavigate: (view: AppView) => void;
}

interface MobileNavProps {
  view: AppView;
  hasReport: boolean;
  onNavigate: (view: AppView) => void;
}

/**
 * Desktop-only collapsible sidebar with primary navigation and the theme toggle. Hidden below the
 * `md` breakpoint, where {@link MobileNav} takes over.
 *
 * @param props - Active view, collapse state, and navigation callbacks.
 */
export function AppSidebar({
  view,
  collapsed,
  hasReport,
  onToggleCollapsed,
  onNavigate,
}: AppSidebarProps) {
  return (
    <aside
      className={`hidden md:flex flex-col justify-between shrink-0 min-h-screen border-r border-border bg-surface transition-all ${
        collapsed ? 'w-16' : 'w-60'
      }`}
    >
      <div className="flex flex-col gap-6 p-4">
        <div className="flex items-center justify-between gap-2 px-2 py-1">
          <div className="flex items-center gap-2 min-w-0">
            <TerminalIcon className="w-4 h-4 shrink-0 text-fg" />
            {!collapsed && (
              <span className="text-sm font-semibold text-fg truncate">PreFlight AI</span>
            )}
          </div>
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label="Toggle sidebar"
            className="p-1.5 rounded text-muted hover:text-fg hover:bg-surface-elevated"
          >
            <PanelLeftIcon className="w-4 h-4" />
          </button>
        </div>

        <nav aria-label="Primary navigation" className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-current={view === 'home' ? 'page' : undefined}
            className={`min-h-[40px] flex items-center gap-2.5 px-2.5 py-2 rounded text-sm font-medium transition-colors ${
              view === 'home'
                ? 'bg-surface-elevated border border-border text-fg'
                : 'text-muted hover:text-fg hover:bg-surface-elevated'
            }`}
          >
            <ScanSearchIcon className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Analyze</span>}
          </button>

          <button
            type="button"
            disabled={!hasReport}
            onClick={() => hasReport && onNavigate('report')}
            aria-current={view === 'report' ? 'page' : undefined}
            className={`min-h-[40px] flex items-center gap-2.5 px-2.5 py-2 rounded text-sm font-medium transition-colors disabled:opacity-40 ${
              view === 'report'
                ? 'bg-surface-elevated border border-border text-fg'
                : 'text-muted hover:text-fg hover:bg-surface-elevated'
            }`}
          >
            <FileBarChartIcon className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Report</span>}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('history')}
            aria-current={view === 'history' ? 'page' : undefined}
            className={`min-h-[40px] flex items-center gap-2.5 px-2.5 py-2 rounded text-sm font-medium transition-colors ${
              view === 'history'
                ? 'bg-surface-elevated border border-border text-fg'
                : 'text-muted hover:text-fg hover:bg-surface-elevated'
            }`}
          >
            <HistoryIcon className="w-4 h-4 shrink-0" />
            {!collapsed && <span>History</span>}
          </button>
        </nav>
      </div>

      <div className="p-4 border-t border-border">
        <ThemeToggle collapsed={collapsed} />
      </div>
    </aside>
  );
}

/**
 * Fixed bottom navigation shown below the `md` breakpoint. Keeps the same three destinations as
 * the sidebar.
 *
 * @param props - Active view, report availability, and the navigation callback.
 */
export function MobileNav({ view, hasReport, onNavigate }: MobileNavProps) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-border bg-surface py-2"
    >
      <button
        type="button"
        onClick={() => onNavigate('home')}
        className={`flex flex-col items-center gap-1 text-xs font-medium ${
          view !== 'report' ? 'text-fg' : 'text-muted'
        }`}
      >
        <ScanSearchIcon className="w-4 h-4" />
        <span>Analyze</span>
      </button>
      <button
        type="button"
        disabled={!hasReport}
        onClick={() => hasReport && onNavigate('report')}
        className={`flex flex-col items-center gap-1 text-xs font-medium disabled:opacity-40 ${
          view === 'report' ? 'text-fg' : 'text-muted'
        }`}
      >
        <FileBarChartIcon className="w-4 h-4" />
        <span>Report</span>
      </button>
      <button
        type="button"
        onClick={() => onNavigate('history')}
        className={`flex flex-col items-center gap-1 text-xs font-medium ${
          view === 'history' ? 'text-fg' : 'text-muted'
        }`}
      >
        <HistoryIcon className="w-4 h-4" />
        <span>History</span>
      </button>
    </nav>
  );
}
