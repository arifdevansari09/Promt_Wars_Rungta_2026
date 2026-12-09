/**
 * Root layout for the App Router. Loads global styles, declares site metadata, and runs a
 * blocking theme script so the stored (or system) theme is applied before first paint.
 */

import type { Metadata } from 'next';
import './globals.css';

/** Page title and description used for SEO and link previews. */
export const metadata: Metadata = {
  title: 'PreFlight AI | Repository Quality & Readiness Audit',
  description:
    'Analyze any public GitHub repository across Code Quality, Security, Efficiency, Testing, Accessibility, and Submission Readiness.',
};

const themeInitScript = `
(function() {
  try {
    var stored = localStorage.getItem('preflight:theme');
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var theme = stored === 'light' || stored === 'dark' ? stored : (prefersDark ? 'dark' : 'dark');
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {
    document.documentElement.classList.add('dark');
  }
})();
`;

/**
 * Renders the document shell: dark-mode default on `<html>`, a skip link for keyboard users,
 * and the theme bootstrap script. `suppressHydrationWarning` covers the class added pre-hydration.
 *
 * @param children - Page content rendered inside the main document body.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="bg-bg text-fg font-sans antialiased">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
