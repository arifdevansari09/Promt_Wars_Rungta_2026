/**
 * HTTP helpers shared by route handlers: bounded request-body handling, client IP resolution,
 * and Server-Sent Events framing.
 */

import type { NextRequest } from 'next/server';

/** Hard cap on the JSON request body; a repository URL needs only a few hundred bytes. */
export const MAX_BODY_BYTES = 2048;

/**
 * Resolves the caller's IP for rate limiting, preferring the first `x-forwarded-for` hop.
 *
 * @param req - Incoming request.
 * @returns Client IP string, or `'unknown'` when no proxy headers are present.
 */
export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() || 'unknown';
  }
  return req.headers.get('x-real-ip') || 'unknown';
}

/**
 * Serializes one server-sent event. Each frame is a single `event:` line, a JSON `data:` line,
 * and a trailing blank line as required by the SSE wire format.
 *
 * @param event - Event name (`progress`, `result`, or `error`).
 * @param data - Payload serialized to JSON.
 * @returns The framed event string.
 */
export function formatSseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}
