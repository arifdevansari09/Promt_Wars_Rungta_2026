import { describe, expect, it } from 'vitest';
import { isIgnoredPath, MAX_FILES, selectRepoFiles } from '@/lib/select';
import type { RepoTreeEntry } from '@/lib/schemas';

describe('selectRepoFiles', () => {
  it('ignores node_modules, lockfiles, and binaries', () => {
    expect(isIgnoredPath('node_modules/react/index.js')).toBe(true);
    expect(isIgnoredPath('package-lock.json')).toBe(true);
    expect(isIgnoredPath('public/logo.png')).toBe(true);
    expect(isIgnoredPath('src/app/page.tsx')).toBe(false);
  });

  it('prioritizes manifest, README, entrypoints, then smaller files', () => {
    const entries: RepoTreeEntry[] = [
      { path: 'src/utils.ts', size: 500, type: 'blob' },
      { path: 'src/large.ts', size: 2000, type: 'blob' },
      { path: 'README.md', size: 1500, type: 'blob' },
      { path: 'package.json', size: 800, type: 'blob' },
      { path: 'src/app/page.tsx', size: 1200, type: 'blob' },
    ];
    const { selected } = selectRepoFiles(entries);
    expect(selected.map((s) => s.path)).toEqual([
      'package.json',
      'README.md',
      'src/app/page.tsx',
      'src/utils.ts',
      'src/large.ts',
    ]);
  });

  it('caps selection at MAX_FILES and skips oversized files', () => {
    const entries: RepoTreeEntry[] = [
      { path: 'huge.ts', size: 200 * 1024, type: 'blob' },
      ...Array.from({ length: 40 }, (_, i) => ({
        path: `src/file-${i}.ts`,
        size: 500,
        type: 'blob' as const,
      })),
    ];
    const { selected, skippedCount } = selectRepoFiles(entries);
    expect(selected).toHaveLength(MAX_FILES);
    expect(skippedCount).toBe(11);
  });
});
