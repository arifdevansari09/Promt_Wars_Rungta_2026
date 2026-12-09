import { describe, expect, it } from 'vitest';
import { parseGitHubRepoUrl } from '@/lib/url';
import { PreFlightError } from '@/lib/errors';

describe('parseGitHubRepoUrl', () => {
  it('parses standard github.com URL', () => {
    expect(parseGitHubRepoUrl('https://github.com/vercel/next.js')).toEqual({
      owner: 'vercel',
      name: 'next.js',
      branch: undefined,
    });
  });

  it('strips .git suffix and trailing slash', () => {
    expect(parseGitHubRepoUrl('https://github.com/acme/preflight-ai.git/')).toEqual({
      owner: 'acme',
      name: 'preflight-ai',
      branch: undefined,
    });
  });

  it('extracts branch from /tree/{branch}', () => {
    expect(parseGitHubRepoUrl('https://github.com/acme/demo/tree/feat/v2')).toEqual({
      owner: 'acme',
      name: 'demo',
      branch: 'feat/v2',
    });
  });

  it('rejects non-github hosts (SSRF defense)', () => {
    expect(() => parseGitHubRepoUrl('https://evil.com/acme/demo')).toThrow(PreFlightError);
    expect(() => parseGitHubRepoUrl('http://127.0.0.1:8080/acme/demo')).toThrow(PreFlightError);
  });

  it('rejects query strings and path traversal', () => {
    expect(() => parseGitHubRepoUrl('https://github.com/acme/demo?tab=readme')).toThrow(
      PreFlightError,
    );
    expect(() => parseGitHubRepoUrl('https://github.com/acme/demo/tree/../../etc')).toThrow(
      PreFlightError,
    );
  });

  it('rejects missing repository name', () => {
    expect(() => parseGitHubRepoUrl('https://github.com/acme')).toThrow(PreFlightError);
  });
});
