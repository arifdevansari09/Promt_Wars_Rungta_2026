'use client';

/**
 * Dark/light theme switch. Toggles the `dark` class on `<html>` and persists the choice to
 * `localStorage` under `preflight:theme`, matching the key read by the layout's init script.
 */

import { useEffect, useState } from 'react';
import { SunMoonIcon } from './Icons';

/**
 * Reads the theme applied at mount, then flips both the document class and storage on click.
 * Storage failures are ignored so private-mode browsers still get a working toggle.
 *
 * @param props.collapsed - Hides the text label when the sidebar is collapsed.
 */
export function ThemeToggle({ collapsed = false }: { collapsed?: boolean }) {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
  }, []);

  function toggle() {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle('dark', nextDark);
    try {
      window.localStorage.setItem('preflight:theme', nextDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
      className="w-full min-h-[40px] flex items-center gap-2 px-2 py-2 rounded text-muted hover:text-fg hover:bg-surface-elevated text-sm font-medium transition-colors"
    >
      <SunMoonIcon className="w-4 h-4 shrink-0" />
      {!collapsed && <span>{isDark ? 'Light theme' : 'Dark theme'}</span>}
    </button>
  );
}
