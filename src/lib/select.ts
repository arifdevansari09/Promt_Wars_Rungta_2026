import type { RepoTreeEntry } from './schemas';

export const MAX_FILES = 30;
export const MAX_FILE_BYTES = 100 * 1024;
export const MAX_TOTAL_BYTES = 300 * 1024;
export const MAX_AI_FILE_CHARS = 20 * 1024;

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

const IGNORED_FILES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'poetry.lock',
  'pipfile.lock',
  'bun.lockb',
]);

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

const MANIFEST_NAMES = new Set(['package.json', 'requirements.txt', 'pyproject.toml']);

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

export interface SelectionResult {
  selected: RepoTreeEntry[];
  skippedCount: number;
}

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
