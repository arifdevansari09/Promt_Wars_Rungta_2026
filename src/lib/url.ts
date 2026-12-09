/**
 * GitHub URL parsing and validation.
 *
 * Accepts `https://github.com/owner/repo` and optional `/tree/<branch>` links, rejects
 * anything else (other hosts, protocols, query strings, traversal) with a
 * {@link PreFlightError}, and returns the parts ingestion needs.
 */
import { z } from 'zod';
import { PreFlightError } from './errors';

/** Owner and repository names: letters, digits, dot, underscore, hyphen, max 100 chars. */
const SEGMENT_REGEX = /^[A-Za-z0-9._-]{1,100}$/;
/** Branch names additionally allow `/` for paths like `feature/login`. */
const BRANCH_REGEX = /^[A-Za-z0-9._/-]{1,200}$/;

/** Validation applied after structural parsing succeeds. */
const ParsedRepoSchema = z.object({
  owner: z.string().regex(SEGMENT_REGEX),
  name: z.string().regex(SEGMENT_REGEX),
  branch: z.string().regex(BRANCH_REGEX).optional(),
});

/** Repository coordinates extracted from a submitted URL. */
export type ParsedGitHubUrl = z.infer<typeof ParsedRepoSchema>;

/**
 * Parses a submitted repository URL.
 *
 * The `.git` suffix is stripped from the name, so both browser and clone URLs work. Branch
 * names may contain slashes and come from the `/tree/<branch>` segment. Any structural
 * problem raises `INVALID_URL` with status 400 and a user-facing message.
 *
 * @param rawUrl URL as entered by the user.
 * @returns Validated owner, name and optional branch.
 * @throws {PreFlightError} `INVALID_URL` when the URL is empty, malformed or unsupported.
 */
export function parseGitHubRepoUrl(rawUrl: string): ParsedGitHubUrl {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new PreFlightError('INVALID_URL', 'Please enter a GitHub repository URL.', 400);
  }
  if (trimmed.includes('..')) {
    throw new PreFlightError('INVALID_URL', 'Invalid path traversal in URL.', 400);
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new PreFlightError(
      'INVALID_URL',
      'Invalid URL format. Use https://github.com/owner/repo.',
      400,
    );
  }

  if (parsed.protocol !== 'https:' || parsed.hostname !== 'github.com') {
    throw new PreFlightError(
      'INVALID_URL',
      'Only https://github.com/<owner>/<repo> URLs are supported.',
      400,
    );
  }

  if (parsed.search || parsed.hash) {
    throw new PreFlightError(
      'INVALID_URL',
      'Repository URL must not include query parameters or fragments.',
      400,
    );
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length < 2) {
    throw new PreFlightError(
      'INVALID_URL',
      'URL must include both owner and repository name.',
      400,
    );
  }

  const owner = segments[0] ?? '';
  let name = segments[1] ?? '';
  if (name.endsWith('.git')) {
    name = name.slice(0, -4);
  }

  if (owner === '.' || owner === '..' || name === '.' || name === '..') {
    throw new PreFlightError('INVALID_URL', 'Invalid owner or repository name.', 400);
  }

  let branch: string | undefined;
  if (segments.length > 2) {
    if (segments[2] === 'tree' && segments.length >= 4) {
      branch = segments.slice(3).join('/');
      if (branch.includes('..')) {
        throw new PreFlightError('INVALID_URL', 'Invalid branch path.', 400);
      }
    } else {
      throw new PreFlightError(
        'INVALID_URL',
        'Unsupported GitHub URL path. Use https://github.com/owner/repo or /tree/branch.',
        400,
      );
    }
  }

  const validated = ParsedRepoSchema.safeParse({ owner, name, branch });
  if (!validated.success) {
    throw new PreFlightError(
      'INVALID_URL',
      'Invalid GitHub owner, repository, or branch name.',
      400,
    );
  }

  return validated.data;
}
