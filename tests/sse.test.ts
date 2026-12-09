import { describe, expect, it } from 'vitest';
import { parseSseBuffer } from '@/lib/sse';

describe('parseSseBuffer', () => {
  it('parses a complete progress frame and clears the remainder', () => {
    const { events, remainder } = parseSseBuffer(
      'event: progress\ndata: {"step":"fetch","pct":10,"message":"go"}\n\n',
    );

    expect(remainder).toBe('');
    expect(events).toEqual([
      { event: 'progress', data: { step: 'fetch', pct: 10, message: 'go' } },
    ]);
  });

  it('keeps an incomplete trailing frame in the remainder', () => {
    const { events, remainder } = parseSseBuffer('event: result\ndata: {"overa');

    expect(events).toEqual([]);
    expect(remainder).toBe('event: result\ndata: {"overa');
  });

  it('parses multiple frames and ignores frames without event or data lines', () => {
    const input =
      'event: progress\ndata: {"pct":20}\n\n' +
      'comment only\n\n' +
      'event: result\ndata: {"score":99}\n\n' +
      'event: progress\ndata: {"pct":30}';

    const { events, remainder } = parseSseBuffer(input);

    expect(events).toEqual([
      { event: 'progress', data: { pct: 20 } },
      { event: 'result', data: { score: 99 } },
    ]);
    expect(remainder).toBe('event: progress\ndata: {"pct":30}');
  });
});
