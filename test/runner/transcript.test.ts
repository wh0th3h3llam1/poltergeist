import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assistantTextOf, parseFinalText } from '../../src/runner/transcript.js';

// stream.sample.jsonl is hand-authored (S4 could not run headless on this host
// — no kiro-cli). Fields confirmed by spike S4.
const sample = readFileSync(join(__dirname, '..', 'fixtures', 'stream.sample.jsonl'), 'utf8');

describe('transcript parsing', () => {
  it('returns the final assistant text from the sample stream-json', () => {
    expect(parseFinalText(sample)).toBe('Here is the plan: rotate, backfill, notify.');
  });

  it('tolerates unknown event types and blank/garbage lines', () => {
    const mixed = [
      '{"type":"weird_future_event","foo":1}',
      '',
      'not json at all',
      '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"hello"}]}}',
    ].join('\n');
    expect(parseFinalText(mixed)).toBe('hello');
  });

  it('reads a result event', () => {
    expect(assistantTextOf({ type: 'result', result: 'final answer' })).toBe('final answer');
  });

  it('reads an assistant content-array event', () => {
    expect(
      assistantTextOf({
        type: 'assistant',
        message: { role: 'assistant', content: [{ type: 'text', text: 'hi' }] },
      }),
    ).toBe('hi');
  });

  it('returns null for a tool_use-only assistant event', () => {
    expect(
      assistantTextOf({
        type: 'assistant',
        message: { role: 'assistant', content: [{ type: 'tool_use', name: 'get_doc', input: {} }] },
      }),
    ).toBeNull();
  });

  it('returns null when there is no assistant text at all', () => {
    expect(parseFinalText('{"type":"system","subtype":"init"}')).toBeNull();
  });
});
