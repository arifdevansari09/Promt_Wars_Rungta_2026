'use client';

import { useEffect, useState } from 'react';

export function ThemeToggle() {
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
      className="min-h-[44px] px-3 py-2 rounded-lg border border-border bg-surface text-fg text-sm font-medium hover:border-border-strong transition-colors"
    >
      {isDark ? 'Theme: Dark' : 'Theme: Light'}
    </button>
  );
}
