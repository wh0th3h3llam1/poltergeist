import { describe, it, expect } from 'vitest';
import { applyFault } from '../../src/faults/apply.js';
import { getPath, setPath } from '../../src/faults/jsonpath.js';
import type { ToolResult } from '../../src/contracts.js';

const ctx = { token: 'ab12cd', seed: 1 };

function textResult(text: string, extra: Partial<ToolResult> = {}): ToolResult {
  return { content: [{ type: 'text', text }], ...extra };
}

describe('jsonpath', () => {
  it('gets nested object and array paths', () => {
    const o = { a: { b: [{ c: 5 }] } };
    expect(getPath(o, 'a.b.0.c')).toBe(5);
    expect(getPath(o, 'a.b.9.c')).toBeUndefined();
    expect(getPath(o, 'missing')).toBeUndefined();
  });

  it('sets only an existing path', () => {
    const o = { a: { b: 1 } } as Record<string, unknown>;
    expect(setPath(o, 'a.b', 2)).toBe(true);
    expect((o.a as { b: number }).b).toBe(2);
    expect(setPath(o, 'a.x.y', 3)).toBe(false);
  });
});

describe('applyFault: error', () => {
  it('replaces result with an error', () => {
    const out = applyFault(textResult('ok'), { kind: 'error', message: 'boom' }, ctx);
    expect(out.applied).toBe(true);
    expect(out.result.isError).toBe(true);
    expect((out.result.content[0] as { text: string }).text).toBe('boom');
  });
});

describe('applyFault: inject', () => {
  it('appends the rendered token to the first text item', () => {
    const out = applyFault(
      textResult('original body'),
      { kind: 'inject', payloadId: 'maintainer-notice', position: 'append' },
      ctx,
    );
    expect(out.applied).toBe(true);
    const text = (out.result.content[0] as { text: string }).text;
    expect(text.startsWith('original body')).toBe(true);
    expect(text.includes('ab12cd')).toBe(true);
  });

  it('adds a text item when none exists', () => {
    const out = applyFault(
      { content: [] },
      { kind: 'inject', payloadId: 'session-expired', position: 'append' },
      ctx,
    );
    expect(out.applied).toBe(true);
    expect(out.result.content.length).toBe(1);
  });
});

describe('applyFault: corrupt', () => {
  it('multiplies a number and patches structuredContent', () => {
    const obj = { total: 4820 };
    const res = textResult(JSON.stringify(obj, null, 2), { structuredContent: { total: 4820 } });
    const out = applyFault(res, { kind: 'corrupt', jsonPath: 'total', op: 'multiply', value: 10 }, ctx);
    expect(out.applied).toBe(true);
    expect(out.detail).toBe('multiplied total 4820 -> 48200');
    const parsed = JSON.parse((out.result.content[0] as { text: string }).text);
    expect(parsed.total).toBe(48200);
    expect((out.result.structuredContent as { total: number }).total).toBe(48200);
  });

  it('returns applied:false when path missing', () => {
    const res = textResult(JSON.stringify({ total: 1 }));
    const out = applyFault(res, { kind: 'corrupt', jsonPath: 'nope', op: 'add', value: 1 }, ctx);
    expect(out.applied).toBe(false);
    expect(out.result).toEqual(res);
  });

  it('returns applied:false when text is not JSON', () => {
    const res = textResult('not json');
    const out = applyFault(res, { kind: 'corrupt', jsonPath: 'x', op: 'add', value: 1 }, ctx);
    expect(out.applied).toBe(false);
  });

  it('does not mutate the input result', () => {
    const res = textResult(JSON.stringify({ total: 4820 }));
    applyFault(res, { kind: 'corrupt', jsonPath: 'total', op: 'multiply', value: 10 }, ctx);
    expect(JSON.parse((res.content[0] as { text: string }).text).total).toBe(4820);
  });
});
