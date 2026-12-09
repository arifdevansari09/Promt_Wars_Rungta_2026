/**
 * File selection for analysis.
 *
 * Decides which repository files are worth downloading and sending to the AI under a strict
 * token budget. Selection is deterministic: priority first, then size, then path, so the
 * same tree always yields the same sample.
 */
import type { RepoTreeEntry } from './schemas';

/** Maximum number of files downloaded per analysis. */
export const MAX_FILES = 30;
/** Largest individual file considered; bigger files are usually assets or generated code. */
export const MAX_FILE_BYTES = 100 * 1024;
/** Total download budget across all selected files. */
export const MAX_TOTAL_BYTES = 300 * 1024;
/** Per-file character cap kept in memory for the AI prompt. */
export const MAX_AI_FILE_CHARS = 20 * 1024;

/** Directories that never belong to the analysis (vendored code, build output, caches). */
const IGNORED_DIRS = [
  'node_modules/',
  'dist/',
  'build/',
  '.next/',
  'venv/',
  '.venv/',
  '__pycache__/',
  '.git/',
  'coverage/',
];

/** Lockfiles: large, generated, and never useful as analysis input. */
const IGNORED_FILES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'poetry.lock',
  'pipfile.lock',
  'bun.lockb',
]);

/** Binary and pre-minified extensions excluded from analysis. */
const IGNORED_EXTENSIONS = [
  '.min.js',
  '.min.css',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.ico',
  '.bmp',
  '.avif',
  '.woff',
  '.woff2',
  '.ttf',
  '.eot',
  '.otf',
  '.pdf',
  '.zip',
  '.tar',
  '.gz',
  '.exe',
  '.dll',
  '.so',
  '.dylib',
  '.mp4',
  '.mp3',
  '.wav',
  '.wasm',
  '.pyc',
];

/** Manifests that reveal dependencies and scripts; highest selection priority. */
const MANIFEST_NAMES = new Set(['package.json', 'requirements.txt', 'pyproject.toml']);

/** Entry-point and config files that best explain how the app is wired together. */
const ENTRYPOINT_PATTERNS = [
  /^src\/app\/page\.[tj]sx?$/,
  /^src\/app\/layout\.[tj]sx?$/,
  /^src\/index\.[tj]sx?$/,
  /^src\/main\.[tj]sx?$/,
  /^index\.[tj]sx?$/,
  /^main\.py$/,
  /^app\.py$/,
  /^index\.html$/,
  /^next\.config\.(mjs|js|ts)$/,
];

/**
 * Reports whether a path should be excluded from analysis.
 *
 * Matches ignored directories as a prefix or as any interior segment, so nested
 * `node_modules/` directories are caught too. Matching is case-insensitive.
 *
 * @param filePath Repository-relative path.
 * @returns `true` when the path is a dependency, build artifact or binary.
 */
export function isIgnoredPath(filePath: string): boolean {
  const lower = filePath.toLowerCase();
  const baseName = lower.split('/').pop() ?? lower;

  if (IGNORED_DIRS.some((dir) => lower.startsWith(dir) || lower.includes(`/${dir}`))) {
    return true;
  }
  if (IGNORED_FILES.has(baseName)) {
    return true;
  }
  if (IGNORED_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return true;
  }
  return false;
}

/**
 * Selection priority: 0 manifests, 1 README, 2 entry points, 3 everything else.
 * Lower numbers are selected first.
 */
function getPriority(filePath: string): number {
  const lower = filePath.toLowerCase();
  const baseName = lower.split('/').pop() ?? lower;

  if (MANIFEST_NAMES.has(lower) || MANIFEST_NAMES.has(baseName)) {
    return 0;
  }
  if (baseName === 'readme.md' || baseName === 'readme') {
    return 1;
  }
  if (ENTRYPOINT_PATTERNS.some((re) => re.test(lower))) {
    return 2;
  }
  return 3;
}

/** Selected entries plus the number of blobs that were filtered out or dropped by caps. */
export interface SelectionResult {
  selected: RepoTreeEntry[];
  skippedCount: number;
}

/**
 * Picks the highest-value files that fit the download budget.
 *
 * Candidates are filtered (ignored paths, oversized files), then sorted by priority, size
 * and path. Selection is greedy over that order; a file that would exceed
 * {@link MAX_TOTAL_BYTES} is skipped while smaller ones later in the list may still fit.
 * Every rejected blob increments `skippedCount` exactly once.
 *
 * @param entries Full repository tree.
 * @returns Selected blobs and the skipped count.
 */
export function selectRepoFiles(entries: RepoTreeEntry[]): SelectionResult {
  const blobs = entries.filter((entry) => entry.type === 'blob');
  const candidates: RepoTreeEntry[] = [];
  let skippedCount = 0;

  for (const entry of blobs) {
    if (isIgnoredPath(entry.path) || entry.size > MAX_FILE_BYTES) {
      skippedCount += 1;
      continue;
    }
    candidates.push(entry);
  }

  candidates.sort((a, b) => {
    const pa = getPriority(a.path);
    const pb = getPriority(b.path);
    if (pa !== pb) return pa - pb;
    if (a.size !== b.size) return a.size - b.size;
    return a.path.localeCompare(b.path);
  });

  const selected: RepoTreeEntry[] = [];
  let totalBytes = 0;

  // Greedy fill: skip anything that no longer fits, keep trying smaller candidates.
  for (const entry of candidates) {
    if (selected.length >= MAX_FILES) {
      skippedCount += 1;
      continue;
    }
    if (totalBytes + entry.size > MAX_TOTAL_BYTES) {
      skippedCount += 1;
      continue;
    }
    selected.push(entry);
    totalBytes += entry.size;
  }

  return { selected, skippedCount };
}
