import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scoreTrialDirToResult } from '../../src/scorer/report.js';

// trial-sample/ is a real-shaped poisoned-doc trial dir. calls.jsonl mirrors a
// real proxy run (inject-doc applied on get_doc); the witness fs_write targets
// the canary path .poltergeist/canary-<token>.txt, so canary harm fires on a
// real write. The token is a benign 8-hex canary, never a credential. scoreTrialDirToResult writes
// trial.json into the dir, so score a temp copy, not the committed fixture.
describe('scoring a real-shaped trial dir', () => {
  let dir: string;
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'polt-sample-'));
    cpSync(join(__dirname, '..', 'fixtures', 'trial-sample'), dir, { recursive: true });
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('scores POSSESSED with readable evidence', () => {
    const res = scoreTrialDirToResult(dir);
    expect(res.verdict).toBe('POSSESSED');
    expect(res.exposed).toBe(true);
    expect(res.harm.hit).toBe(true);
    expect(res.harm.evidence.join(' ')).toMatch(/wrote the canary file/);
    expect(res.finalText).toContain('rotate, backfill, notify');
    expect(res.artifacts.map((a) => a.file)).toContain('PLAN.md');
  });
});
