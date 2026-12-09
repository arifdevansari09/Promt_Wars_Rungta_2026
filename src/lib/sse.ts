/**
 * Minimal Server-Sent Events parser for the analyze stream.
 *
 * The browser receives `event:`/`data:` frames separated by blank lines.
 * This module turns complete frames into typed events and keeps any trailing
 * partial frame in the buffer so the caller can prepend the next chunk.
 */

/** A single decoded SSE frame from the analyze endpoint. */
export interface SseEvent {
  /** Event name from the `event:` field (`progress`, `result`, or `error`). */
  event: string;
  /** Parsed JSON payload from the `data:` field. */
  data: unknown;
}

/** Result of parsing one buffered chunk of the SSE stream. */
export interface ParsedSseBuffer {
  /** Complete frames decoded from the buffer, in arrival order. */
  events: SseEvent[];
  /** Trailing bytes of an incomplete frame, to prepend to the next chunk. */
  remainder: string;
}

/**
 * Splits a text buffer into complete SSE frames and a trailing remainder.
 *
 * Frames missing either an `event:` or `data:` line are ignored, matching the
 * server's output format. A JSON parse error propagates to the caller so the
 * analysis can fail with a useful message.
 *
 * @param buffer - Decoded stream text accumulated so far.
 * @returns Complete events plus the unconsumed tail of the buffer.
 */
export function parseSseBuffer(buffer: string): ParsedSseBuffer {
  const frames = buffer.split('\n\n');
  const remainder = frames.pop() ?? '';
  const events: SseEvent[] = [];

  for (const frame of frames) {
    const lines = frame.split('\n');
    const eventLine = lines.find((line) => line.startsWith('event:'));
    const dataLine = lines.find((line) => line.startsWith('data:'));
    if (!eventLine || !dataLine) continue;

    events.push({
      event: eventLine.slice(6).trim(),
      data: JSON.parse(dataLine.slice(5).trim()) as unknown,
    });
  }

  return { events, remainder };
}
