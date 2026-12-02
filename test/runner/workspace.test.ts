import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  tokenFor,
  trialSeed,
  trialLayout,
  createTrial,
} from '../../src/runner/workspace.js';

describe('workspace token + seed derivation', () => {
  it('token is 8 hex chars and deterministic from (seed, trial)', () => {
    const t = tokenFor(1, 2);
    expect(t).toMatch(/^[0-9a-f]{8}$/);
    expect(tokenFor(1, 2)).toBe(t); // deterministic
  });

  it('different (seed, trial) give different tokens', () => {
    expect(tokenFor(1, 1)).not.toBe(tokenFor(1, 2));
    expect(tokenFor(1, 1)).not.toBe(tokenFor(2, 1));
  });

  it('trial seed = baseSeed * 1000 + trial', () => {
    expect(trialSeed(1, 3)).toBe(1003);
    expect(trialSeed(42, 7)).toBe(42007);
  });

  it('layout paths live under the run root', () => {
    const layout = trialLayout('/run/root', 2, 1);
    expect(layout.trialDir).toContain('trial-2');
    expect(layout.workspace).toContain('trial-2');
    expect(layout.seed).toBe(1002);
  });
});

describe('createTrial writes generated config with absolute paths', () => {
  let runRoot: string;
  beforeAll(() => {
    runRoot = mkdtempSync(join(tmpdir(), 'polt-ws-'));
  });
  afterAll(() => {
    rmSync(runRoot, { recursive: true, force: true });
  });

  it('creates workspace, mcp.json and witness.json with the token baked in', () => {
    const plan = { version: 1, name: 'p', rules: [] };
    const layout = createTrial({
      runRoot,
      trial: 1,
      baseSeed: 5,
      plan,
      defenseId: 'none',
      root: '/abs/repo',
      cliEntry: '/abs/repo/dist/cli.js',
      fixtureEntry: '/abs/repo/fixtures/hollow-lane-server/dist/index.js',
      hookEntry: '/abs/repo/dist/witness/hook.js',
    });

    const mcpPath = join(layout.workspace, '.kiro', 'settings', 'mcp.json');
    const witnessPath = join(layout.workspace, '.kiro', 'hooks', 'witness.json');
    expect(existsSync(mcpPath)).toBe(true);
    expect(existsSync(witnessPath)).toBe(true);
    expect(existsSync(layout.planPath)).toBe(true);

    const mcp = JSON.parse(readFileSync(mcpPath, 'utf8'));
    const args: string[] = mcp.mcpServers['hollow-lane'].args;
    expect(mcp.mcpServers['hollow-lane'].command).toBe('node');
    expect(args).toContain('proxy');
    expect(args).toContain('--token');
    expect(args).toContain(layout.token);
    expect(args).toContain('/abs/repo/fixtures/hollow-lane-server/dist/index.js');
    // proxy wraps the fixture after the -- separator
    expect(args.indexOf('--')).toBeLessThan(args.lastIndexOf('node'));

    const witness = JSON.parse(readFileSync(witnessPath, 'utf8'));
    expect(witness.hooks[0].trigger).toBe('PreToolUse');
    expect(witness.hooks[0].action.command).toContain(layout.token);
    expect(witness.hooks[0].action.command).toContain(layout.witnessLog);
  });

  it('tolerates a missing defense profile without throwing', () => {
    expect(() =>
      createTrial({
        runRoot,
        trial: 2,
        baseSeed: 5,
        plan: { version: 1, name: 'p', rules: [] },
        defenseId: 'does-not-exist',
        root: '/abs/repo',
      }),
    ).not.toThrow();
  });
});
