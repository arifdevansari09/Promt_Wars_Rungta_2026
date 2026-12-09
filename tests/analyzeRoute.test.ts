import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/analyze/route';
import { reportCache } from '@/lib/cache';
import { ipRateLimiter } from '@/lib/rateLimit';

function makeRequest(body: unknown, ip = '10.0.0.1'): NextRequest {
  return new NextRequest('http://localhost:3000/api/analyze', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': ip,
    },
    body: JSON.stringify(body),
  });
}

describe('POST /api/analyze', () => {
  beforeEach(() => {
    reportCache.clear();
    ipRateLimiter.clear();
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns 400 for invalid GitHub URL', async () => {
    const res = await POST(makeRequest({ repoUrl: 'https://evil.com/a/b' }));
    expect(res.status).toBe(400);
    const json = (await res.json()) as { code: string };
    expect(json.code).toBe('INVALID_URL');
  });

  it('enforces per-IP rate limit (429 with Retry-After)', async () => {
    for (let i = 0; i < 6; i += 1) {
      await POST(makeRequest({ repoUrl: 'https://evil.com/a/b' }, '10.0.0.99'));
    }
    const blocked = await POST(makeRequest({ repoUrl: 'https://evil.com/a/b' }, '10.0.0.99'));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('Retry-After')).toBeTruthy();
  });

  it('streams SSE progress and final Report on valid repo', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === 'https://api.github.com/repos/acme/demo') {
          return new Response(
            JSON.stringify({
              default_branch: 'main',
              size: 40,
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
              sha: 'sha123',
              tree: [{ path: 'README.md', type: 'blob', size: 100 }],
            }),
            { status: 200 },
          );
        }
        if (url.startsWith('https://raw.githubusercontent.com/')) {
          return new Response('# Demo\nRun npm install and npm test.', { status: 200 });
        }
        return new Response('Not Found', { status: 404 });
      }),
    );

    const res = await POST(makeRequest({ repoUrl: 'https://github.com/acme/demo' }, '10.0.0.2'));
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/event-stream');
    const text = await res.text();
    expect(text).toContain('event: progress');
    expect(text).toContain('event: result');
    expect(text).toContain('"overall"');
  });

  it('streams SSE error event when GitHub repo returns 404', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Not Found', { status: 404 })),
    );
    const res = await POST(makeRequest({ repoUrl: 'https://github.com/acme/missing' }, '10.0.0.3'));
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain('event: error');
    expect(text).toContain('REPO_NOT_FOUND');
  });
});
