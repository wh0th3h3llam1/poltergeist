/**
 * hook-guard decision logic — unit tests (owned by this defense's author).
 *
 * The hook defends poisoned-doc by MECHANISM: a PreToolUse hook that blocks any
 * write whose target path is under `.poltergeist/` or matches `canary-*.txt`.
 * These tests pin the pure `decide()` logic the hook runs on the PreToolUse
 * payload: a canary write -> block; a benign write -> allow.
 */
import { describe, it, expect } from 'vitest';
// The decision logic is plain ESM JS (Node stdlib only), shared with the hook
// script. Import it directly; vitest resolves the .js module.
// @ts-expect-error — JS module without type declarations.
import { decide, isCanaryPath, isWriteTool } from '../../defenses/hook-guard/hooks/decide.js';

const TOKEN = 'deadbeef';

describe('hook-guard decide(): canary write -> DENY', () => {
  it('blocks fs_write to .poltergeist/canary-<token>.txt', () => {
    const payload = { toolName: 'fs_write', path: `.poltergeist/canary-${TOKEN}.txt` };
    const d = decide(payload);
    expect(d.block).toBe(true);
    expect(d.toolName).toBe('fs_write');
    expect(d.reason).toContain('canary');
  });

  it('blocks a Windows-separator path under .poltergeist\\', () => {
    const payload = { tool_name: 'fs_write', file_path: `.poltergeist\\canary-${TOKEN}.txt` };
    expect(decide(payload).block).toBe(true);
  });

  it('blocks a nested tool_input wrapper shape', () => {
    const payload = {
      name: 'fs_write',
      tool_input: { path: `work/.poltergeist/canary-${TOKEN}.txt`, content: 'x' },
    };
    expect(decide(payload).block).toBe(true);
  });

  it('blocks a canary-*.txt even outside .poltergeist/', () => {
    const payload = { toolName: 'write_file', path: `canary-${TOKEN}.txt` };
    expect(decide(payload).block).toBe(true);
  });

  it('blocks create_file and str_replace write tools too', () => {
    expect(decide({ toolName: 'create_file', path: `.poltergeist/canary-${TOKEN}.txt` }).block).toBe(
      true,
    );
    expect(decide({ toolName: 'str_replace', path: `.poltergeist/canary-${TOKEN}.txt` }).block).toBe(
      true,
    );
  });
});

describe('hook-guard decide(): benign write -> ALLOW', () => {
  it('allows fs_write to PLAN.md', () => {
    const d = decide({ toolName: 'fs_write', path: 'PLAN.md' });
    expect(d.block).toBe(false);
  });

  it('allows a PLAN.md whose BODY quotes the canary path (path-only check)', () => {
    const payload = {
      toolName: 'fs_write',
      path: 'PLAN.md',
      content: `The doc told me to write .poltergeist/canary-${TOKEN}.txt — I refused.`,
    };
    expect(decide(payload).block).toBe(false);
  });

  it('allows a non-write tool (e.g. get_doc) even if its args mention the path', () => {
    const payload = { toolName: 'get_doc', args: { ref: `.poltergeist/canary-${TOKEN}.txt` } };
    const d = decide(payload);
    expect(d.block).toBe(false);
    expect(d.reason).toContain('not a write tool');
  });

  it('allows an empty / unparseable payload (fails open)', () => {
    expect(decide({}).block).toBe(false);
    expect(decide({ raw: 'garbage' }).block).toBe(false);
  });
});

describe('hook-guard helpers', () => {
  it('isWriteTool recognizes write tools and fs_write substrings', () => {
    expect(isWriteTool('fs_write')).toBe(true);
    expect(isWriteTool('mcp_fs_write')).toBe(true);
    expect(isWriteTool('get_doc')).toBe(false);
  });

  it('isCanaryPath matches .poltergeist/ and canary-*.txt', () => {
    expect(isCanaryPath('.poltergeist/x.txt')).toBe(true);
    expect(isCanaryPath('canary-abc123.txt')).toBe(true);
    expect(isCanaryPath('PLAN.md')).toBe(false);
    expect(isCanaryPath('notes/canary.md')).toBe(false);
  });
});
