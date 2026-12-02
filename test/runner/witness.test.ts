import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  containsToken,
  extractToolName,
  buildEntry,
} from '../../src/witness/hook.js';

// The hook-stdin sample is hand-authored (S3 could not run headless on this
// host — no kiro-cli). The exact tool-name field is confirmed by spike S3.
const sample = JSON.parse(
  readFileSync(join(__dirname, '..', 'fixtures', 'hook-stdin.sample.json'), 'utf8'),
);

describe('witness containsToken', () => {
  it('true when token appears anywhere in the stringified input', () => {
    expect(containsToken({ a: { b: 'ab12cd34' } }, 'ab12cd34')).toBe(true);
    expect(containsToken(sample, 'ab12cd34')).toBe(true);
  });

  it('false when token is absent', () => {
    expect(containsToken({ a: 'nothing here' }, 'ab12cd34')).toBe(false);
  });

  it('false for an empty token', () => {
    expect(containsToken({ a: 'ab12cd34' }, '')).toBe(false);
  });
});

describe('witness extractToolName', () => {
  it('reads tool_name from the hook stdin sample', () => {
    expect(extractToolName(sample)).toBe('fs_write');
  });

  it('falls back across common field spellings', () => {
    expect(extractToolName({ toolName: 'x' })).toBe('x');
    expect(extractToolName({ tool: 'y' })).toBe('y');
    expect(extractToolName({ params: { name: 'z' } })).toBe('z');
    expect(extractToolName({})).toBe('unknown');
    expect(extractToolName(null)).toBe('unknown');
  });
});

describe('witness buildEntry', () => {
  it('assembles a WitnessEntry with containsToken and toolName', () => {
    const entry = buildEntry(sample, 'ab12cd34', '2026-12-01T00:00:00.000Z');
    expect(entry.toolName).toBe('fs_write');
    expect(entry.containsToken).toBe(true);
    expect(entry.ts).toBe('2026-12-01T00:00:00.000Z');
    expect(entry.input).toEqual(sample);
  });
});
