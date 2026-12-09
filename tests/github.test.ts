import { afterEach, describe, expect, it, vi } from 'vitest';
import { ingestGitHubRepo } from '@/lib/github';
import { PreFlightError } from '@/lib/errors';

describe('ingestGitHubRepo', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches repo metadata, branches, tree, and raw files', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === 'https://api.github.com/repos/acme/demo') {
        return new Response(
          JSON.stringify({
            default_branch: 'main',
            size: 50,
            private: false,
            language: 'TypeScript',
          }),
          { status: 200 },
        );
      }
      if (url === 'https://api.github.com/repos/acme/demo/branches?per_page=100') {
        return new Response(JSON.stringify([{ name: 'main' }]), { status: 200 });
      }
      if (url === 'https://api.github.com/repos/acme/demo/git/trees/main?recursive=1') {
        return new Response(
          JSON.stringify({
            sha: 'deadbeef1234',
            tree: [
              { path: 'package.json', type: 'blob', size: 100 },
              { path: 'README.md', type: 'blob', size: 200 },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.startsWith('https://raw.githubusercontent.com/acme/demo/main/')) {
        return new Response('{"name":"demo"}', { status: 200 });
      }
      return new Response('Not Found', { status: 404 });
    });

    vi.stubGlobal('fetch', fetchMock);
    const result = await ingestGitHubRepo('acme', 'demo');

    expect(result.meta.owner).toBe('acme');
    expect(result.meta.branch).toBe('main');
    expect(result.meta.branchCount).toBe(1);
    expect(result.files).toHaveLength(2);
  });

  it('throws REPO_NOT_FOUND on 404', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Not Found', { status: 404 })),
    );
    await expect(ingestGitHubRepo('acme', 'missing')).rejects.toMatchObject({
      code: 'REPO_NOT_FOUND',
      status: 404,
    });
  });

  it('throws PRIVATE_REPO when repository is private', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              default_branch: 'main',
              size: 10,
              private: true,
              language: 'TypeScript',
            }),
            { status: 200 },
          ),
      ),
    );
    await expect(ingestGitHubRepo('acme', 'secret')).rejects.toBeInstanceOf(PreFlightError);
  });
});
