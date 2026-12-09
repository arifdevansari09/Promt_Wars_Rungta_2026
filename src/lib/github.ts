import { z } from 'zod';
import { PreFlightError } from './errors';
import type { RepoFile, RepoMeta, RepoTreeEntry } from './schemas';
import { MAX_AI_FILE_CHARS, selectRepoFiles } from './select';

const REQUEST_TIMEOUT_MS = 8000;
const DOWNLOAD_CONCURRENCY = 6;

const GitHubRepoSchema = z.object({
  default_branch: z.string().min(1),
  size: z.number().nonnegative(),
  private: z.boolean(),
  language: z.string().nullable(),
});

const GitHubBranchesSchema = z.array(z.object({ name: z.string() }));

const GitHubTreeSchema = z.object({
  sha: z.string().min(1),
  truncated: z.boolean().optional(),
  tree: z.array(
    z.object({
      path: z.string().min(1),
      type: z.enum(['blob', 'tree', 'commit']),
      size: z.number().nonnegative().optional(),
    }),
  ),
});

function buildGitHubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'PreFlight-AI-Analyzer',
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchWithTimeout(url: string, headers?: Record<string, string>): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { headers, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new PreFlightError('GITHUB_RATE_LIMIT', 'GitHub request timed out.', 503);
    }
    throw new PreFlightError('INTERNAL', 'Failed to reach GitHub.', 500);
  } finally {
    clearTimeout(timer);
  }
}

function encodeRepoPath(filePath: string): string {
  const segments = filePath.split('/');
  for (const seg of segments) {
    if (seg === '..' || seg === '.') {
      throw new PreFlightError('INVALID_URL', 'Invalid file path in repository.', 400);
    }
  }
  return segments.map((seg) => encodeURIComponent(seg)).join('/');
}

async function fetchGitHubJson<T>(url: string, schema: z.ZodType<T>): Promise<T> {
  const res = await fetchWithTimeout(url, buildGitHubHeaders());
  if (res.status === 404) {
    throw new PreFlightError('REPO_NOT_FOUND', 'Repository or branch not found.', 404);
  }
  if (res.status === 403 || res.status === 429) {
    throw new PreFlightError(
      'GITHUB_RATE_LIMIT',
      'GitHub API rate limit reached. Try again later or configure GITHUB_TOKEN.',
      503,
    );
  }
  if (!res.ok) {
    throw new PreFlightError('INTERNAL', `GitHub API returned status ${res.status}.`, 500);
  }
  const json: unknown = await res.json();
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new PreFlightError('INTERNAL', 'Unexpected response shape from GitHub API.', 500);
  }
  return parsed.data;
}

async function downloadRawFiles(
  owner: string,
  name: string,
  branch: string,
  entries: RepoTreeEntry[],
): Promise<RepoFile[]> {
  const results: RepoFile[] = [];
  let cursor = 0;

  async function worker(): Promise<void> {
    while (cursor < entries.length) {
      const idx = cursor;
      cursor += 1;
      const entry = entries[idx];
      if (!entry) continue;

      const encodedOwner = encodeURIComponent(owner);
      const encodedName = encodeURIComponent(name);
      const encodedBranch = encodeRepoPath(branch);
      const encodedPath = encodeRepoPath(entry.path);
      const rawUrl = `https://raw.githubusercontent.com/${encodedOwner}/${encodedName}/${encodedBranch}/${encodedPath}`;

      try {
        const res = await fetchWithTimeout(rawUrl);
        if (!res.ok) continue;
        const text = await res.text();
        const truncated = text.length > MAX_AI_FILE_CHARS;
        results.push({
          path: entry.path,
          content: truncated ? text.slice(0, MAX_AI_FILE_CHARS) : text,
          size: entry.size,
          truncated,
        });
      } catch {
        // Skip individual file timeout/error to keep analysis resilient
      }
    }
  }

  const workers = Array.from({ length: Math.min(DOWNLOAD_CONCURRENCY, entries.length) }, () =>
    worker(),
  );
  await Promise.all(workers);
  return results;
}

export interface IngestedRepo {
  meta: RepoMeta;
  files: RepoFile[];
  skippedCount: number;
  warnings: string[];
}

export async function ingestGitHubRepo(
  owner: string,
  name: string,
  requestedBranch?: string,
): Promise<IngestedRepo> {
  const safeOwner = encodeURIComponent(owner);
  const safeName = encodeURIComponent(name);
  const warnings: string[] = [];

  const repoInfo = await fetchGitHubJson(
    `https://api.github.com/repos/${safeOwner}/${safeName}`,
    GitHubRepoSchema,
  );

  if (repoInfo.private) {
    throw new PreFlightError('PRIVATE_REPO', 'Private repositories are not supported.', 404);
  }

  const branch = requestedBranch ?? repoInfo.default_branch;
  const branches = await fetchGitHubJson(
    `https://api.github.com/repos/${safeOwner}/${safeName}/branches?per_page=100`,
    GitHubBranchesSchema,
  );

  const safeBranch = encodeRepoPath(branch);
  const treeData = await fetchGitHubJson(
    `https://api.github.com/repos/${safeOwner}/${safeName}/git/trees/${safeBranch}?recursive=1`,
    GitHubTreeSchema,
  );

  const hasOversizedRepo = repoInfo.size > 50 * 1024;
  if (hasOversizedRepo) {
    warnings.push('Repository exceeds 50 MB; only sampled top-priority files were analyzed.');
  }
  if (treeData.truncated) {
    warnings.push('Repository tree was truncated by GitHub API.');
  }

  const tree: RepoTreeEntry[] = treeData.tree
    .filter((item): item is { path: string; type: 'blob' | 'tree'; size?: number } =>
      item.type === 'blob' || item.type === 'tree',
    )
    .map((item) => ({
      path: item.path,
      type: item.type,
      size: item.size ?? 0,
    }));

  const { selected, skippedCount } = selectRepoFiles(tree);
  const files = await downloadRawFiles(owner, name, branch, selected);

  return {
    meta: {
      owner,
      name,
      branch,
      sha: treeData.sha,
      sizeKb: repoInfo.size,
      branchCount: branches.length,
      language: repoInfo.language,
      isPrivate: repoInfo.private,
      hasOversizedRepo,
      tree,
    },
    files,
    skippedCount,
    warnings,
  };
}
