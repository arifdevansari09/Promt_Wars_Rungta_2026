/**
 * `POST /api/analyze` - audits a public GitHub repository and streams the result as SSE.
 *
 * Lifecycle: rate limit -> read and validate body -> parse repo URL -> open the event stream,
 * then ingest from GitHub -> cache lookup (skip analyzers on a known commit) -> static analyzers
 * -> Gemini review -> score -> cache store -> stream `progress`, `result`, or `error` events.
 */

import { NextRequest, NextResponse } from 'next/server';
import { runStaticAnalyzers, buildReadinessChecklist, hasUiFiles } from '@/lib/analyzers';
import { createFinding } from '@/lib/analyzers/helpers';
import { reportCache } from '@/lib/cache';
import { PreFlightError } from '@/lib/errors';
import { runGeminiReview } from '@/lib/gemini';
import { ingestGitHubRepo } from '@/lib/github';
import { MAX_BODY_BYTES, formatSseEvent, getClientIp } from '@/lib/http';
import { ipRateLimiter } from '@/lib/rateLimit';
import {
  AnalyzeRequestSchema,
  ReportSchema,
  type ProgressEventPayload,
  type Report,
} from '@/lib/schemas';
import { computeReportScores, sortFindings } from '@/lib/scoring';
import { parseGitHubRepoUrl } from '@/lib/url';

/** Run on the Node.js runtime rather than the Edge runtime, supporting long streamed analyses. */
export const runtime = 'nodejs';
/** Upper bound for the full run (ingest + analyzers + Gemini) on serverless platforms. */
export const maxDuration = 60;

/**
 * Handles an audit request. Rejects rate-limited callers (429 with `Retry-After`) and malformed
 * bodies (400) before opening the stream; once streaming, every failure is reported as an
 * `error` event with HTTP 200 so the client can surface the message.
 *
 * @param req - JSON request body of shape `{ repoUrl: string }`.
 * @returns An SSE response stream, or a JSON error response for pre-stream failures.
 */
export async function POST(req: NextRequest): Promise<Response> {
  const ip = getClientIp(req);
  const rateCheck = ipRateLimiter.check(ip);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        code: 'RATE_LIMITED',
        message: `Rate limit exceeded. Try again in ${rateCheck.retryAfterSec} seconds.`,
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rateCheck.retryAfterSec) },
      },
    );
  }

  let bodyText = '';
  try {
    bodyText = await req.text();
  } catch {
    return NextResponse.json(
      { code: 'INVALID_URL', message: 'Unable to read request body.' },
      { status: 400 },
    );
  }

  if (bodyText.length > MAX_BODY_BYTES) {
    return NextResponse.json(
      { code: 'INVALID_URL', message: 'Request body exceeds 2 KB limit.' },
      { status: 400 },
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(bodyText);
  } catch {
    return NextResponse.json(
      { code: 'INVALID_URL', message: 'Request body must be valid JSON.' },
      { status: 400 },
    );
  }

  const reqValidation = AnalyzeRequestSchema.safeParse(parsedJson);
  if (!reqValidation.success) {
    return NextResponse.json(
      {
        code: 'INVALID_URL',
        message: reqValidation.error.issues[0]?.message ?? 'Invalid repository URL.',
      },
      { status: 400 },
    );
  }

  let parsedRepo: ReturnType<typeof parseGitHubRepoUrl>;
  try {
    parsedRepo = parseGitHubRepoUrl(reqValidation.data.repoUrl);
  } catch (err) {
    const status = err instanceof PreFlightError ? err.status : 400;
    const code = err instanceof PreFlightError ? err.code : 'INVALID_URL';
    const message = err instanceof Error ? err.message : 'Invalid GitHub URL.';
    return NextResponse.json({ code, message }, { status });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const sendProgress = (payload: ProgressEventPayload) => {
        controller.enqueue(encoder.encode(formatSseEvent('progress', payload)));
      };

      try {
        sendProgress({
          step: 'fetch',
          pct: 15,
          message: `Fetching ${parsedRepo.owner}/${parsedRepo.name} from GitHub...`,
        });

        const ingested = await ingestGitHubRepo(
          parsedRepo.owner,
          parsedRepo.name,
          parsedRepo.branch,
        );

        const cacheKey = `${ingested.meta.owner}/${ingested.meta.name}@${ingested.meta.sha}`;
        const cached = reportCache.get(cacheKey);
        if (cached) {
          // Cache hits still get a fresh `analyzedAt` so history entries sort to the top.
          const refreshedReport = ReportSchema.parse({
            ...cached,
            analyzedAt: new Date().toISOString(),
          });
          sendProgress({ step: 'done', pct: 100, message: 'Loaded cached report.' });
          controller.enqueue(encoder.encode(formatSseEvent('result', refreshedReport)));
          controller.close();
          return;
        }

        sendProgress({
          step: 'analyze',
          pct: 45,
          message: `Running static analyzers on ${ingested.files.length} files...`,
        });

        const staticFindings = runStaticAnalyzers(ingested.files, ingested.meta);
        const readiness = buildReadinessChecklist(ingested.files, ingested.meta);

        sendProgress({
          step: 'ai',
          pct: 70,
          message: 'Running Gemini AI review...',
        });

        const geminiResult = await runGeminiReview(ingested.meta, ingested.files, staticFindings);
        const warnings = [...ingested.warnings];
        if (geminiResult.warning) {
          warnings.push(geminiResult.warning);
        }

        const repoFullName = `${ingested.meta.owner}/${ingested.meta.name}`;
        const aiFindings = (geminiResult.review?.findings ?? []).map((f, idx) =>
          createFinding({
            repoFullName,
            ruleId: `AI${String(idx + 1).padStart(3, '0')}`,
            dimension: f.dimension,
            severity: f.severity,
            title: f.title,
            file: f.file,
            line: f.line ?? null,
            evidence: `${f.file}${f.line ? `:${f.line}` : ''}`,
            explanation: f.explanation,
            fixHint: f.fixHint,
            source: 'ai',
          }),
        );

        const allFindings = sortFindings([...staticFindings, ...aiFindings]);

        sendProgress({
          step: 'score',
          pct: 90,
          message: 'Computing dimension and overall scores...',
        });

        const a11yApplicable = hasUiFiles(ingested.meta, ingested.files);
        const { dimensions, overall, grade } = computeReportScores(
          allFindings,
          geminiResult.review,
          a11yApplicable,
        );

        const report: Report = ReportSchema.parse({
          repo: {
            owner: ingested.meta.owner,
            name: ingested.meta.name,
            branch: ingested.meta.branch,
            sha: ingested.meta.sha,
            sizeKb: ingested.meta.sizeKb,
            branchCount: ingested.meta.branchCount,
            language: ingested.meta.language,
          },
          analyzedAt: new Date().toISOString(),
          filesAnalyzed: ingested.files.length,
          filesSkipped: ingested.skippedCount,
          overall,
          grade,
          dimensions,
          findings: allFindings,
          readiness,
          suggestedTests: geminiResult.review?.suggestedTests ?? [],
          summary:
            geminiResult.review?.summary ??
            `Static analysis completed on ${ingested.files.length} files with ${allFindings.length} findings.`,
          topFixes:
            geminiResult.review?.topFixes ??
            allFindings.slice(0, 5).map((f) => `${f.title} (${f.file ?? 'repo'})`),
          aiStatus: geminiResult.aiStatus,
          warnings,
        });

        reportCache.set(cacheKey, report);

        sendProgress({ step: 'done', pct: 100, message: 'Analysis complete.' });
        controller.enqueue(encoder.encode(formatSseEvent('result', report)));
      } catch (err) {
        const code = err instanceof PreFlightError ? err.code : 'INTERNAL';
        const message =
          err instanceof PreFlightError
            ? err.message
            : 'An unexpected error occurred during analysis.';
        // Stream-level failures use an `error` event because headers are already sent.
        controller.enqueue(encoder.encode(formatSseEvent('error', { code, message })));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
