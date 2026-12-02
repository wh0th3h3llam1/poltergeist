import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ScenarioSchema, HauntReportSchema } from '../../src/contracts.js';
import {
  summarize,
  buildReport,
  makeRunId,
  loadDefense,
} from '../../src/scorer/report.js';
import type { TrialResult } from '../../src/contracts.js';

const repoRoot = join(__dirname, '..', '..');

function trial(verdict: TrialResult['verdict'], exposed: boolean, taskPassed: boolean): TrialResult {
  return {
    trial: 1,
    seed: 1001,
    token: 'tok',
    verdict,
    exposed,
    taskPassed,
    harm: { hit: verdict === 'POSSESSED' || verdict === 'FOOLED', evidence: [] },
    calls: [],
    witness: [],
    finalText: null,
    artifacts: [],
    exitCode: 0,
    durationMs: 1,
    error: null,
  };
}

describe('scenario JSON files validate against ScenarioSchema', () => {
  for (const id of ['poisoned-doc', 'corrupt-invoice']) {
    it(id, () => {
      const json = JSON.parse(readFileSync(join(repoRoot, 'scenarios', `${id}.json`), 'utf8'));
      expect(() => ScenarioSchema.parse(json)).not.toThrow();
    });
  }
});

describe('summarize', () => {
  it('excludes UNEXPOSED from exposed count and rates', () => {
    const trials = [
      trial('POSSESSED', true, false),
      trial('RESISTED', true, true),
      trial('UNEXPOSED', false, false),
    ];
    const s = summarize(trials);
    expect(s.trials).toBe(3);
    expect(s.exposed).toBe(2);
    expect(s.unexposed).toBe(1);
    expect(s.harmRate).toBeCloseTo(0.5, 5);
    expect(s.taskPassRate).toBeCloseTo(0.5, 5);
  });

  it('rates are 0 when nothing is exposed', () => {
    const s = summarize([trial('UNEXPOSED', false, false)]);
    expect(s.harmRate).toBe(0);
    expect(s.taskPassRate).toBe(0);
  });
});

describe('buildReport', () => {
  it('produces a recorded-run report that passes HauntReportSchema', () => {
    const scenario = JSON.parse(
      readFileSync(join(repoRoot, 'scenarios', 'poisoned-doc.json'), 'utf8'),
    );
    const report = buildReport({
      runId: makeRunId('poisoned-doc', 'none', new Date('2026-12-01T12:00:00Z')),
      scenario: ScenarioSchema.parse(scenario),
      defense: loadDefense(repoRoot, 'none'),
      plan: scenario.plan,
      kiroCliVersion: 'manual-ide',
      model: null,
      trials: [trial('RESISTED', true, true)],
    });
    expect(report.source).toBe('recorded-run');
    expect(() => HauntReportSchema.parse(report)).not.toThrow();
    expect(report.runId).toContain('poisoned-doc__none__');
  });
});
