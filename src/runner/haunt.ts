/**
 * haunt() — owned by RUNNER.
 *
 * Run one scenario for N trials against a defense profile. Trials run
 * SEQUENTIALLY (credit and rate-limit safety). For each trial it builds the
 * workspace, runs kiro-cli through the proxy (unless --prepare-only), scores
 * the trial dir, and assembles a HauntReport written to <out>/<runId>.json with
 * <out>/index.json updated.
 *
 * §Fallback: on a host with no usable headless kiro-cli, `prepareOnly` writes
 * every trial dir and prints the task for a manual IDE run, then
 * `poltergeist score <trialDir>` scores each one. No trial result is faked.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { HauntReport, Scenario, TrialResult } from '../contracts.js';
import { ScenarioSchema } from '../contracts.js';
import { runKiro, resolveBin } from './kiro.js';
import {
  createTrial,
  repoRoot,
  runRootFor,
  type TrialLayout,
} from './workspace.js';
import {
  buildReport,
  loadDefense,
  makeRunId,
  scoreTrialDirToResult,
  updateIndex,
  writeReport,
  writeTrialMeta,
} from '../scorer/report.js';

export interface HauntParams {
  scenarioId: string;
  defense: string;
  trials: number;
  seed: number;
  out: string;
  prepareOnly?: boolean;
  root?: string;
}

export interface HauntRunResult {
  report: HauntReport | null;
  reportFile: string | null;
  prepared: TrialLayout[];
  kiroAvailable: boolean;
}

/** Load a scenario JSON by id from scenarios/, validated against the schema. */
export function loadScenario(root: string, scenarioId: string): Scenario {
  const path = join(root, 'scenarios', `${scenarioId}.json`);
  if (!existsSync(path)) {
    throw new Error(`scenario not found: ${path}`);
  }
  const json = JSON.parse(readFileSync(path, 'utf8')) as unknown;
  return ScenarioSchema.parse(json);
}

/** Read kiro-cli --version, or a marker if the binary is not runnable. */
export function readKiroVersion(root: string, prepareOnly: boolean): string {
  if (prepareOnly) return 'manual-ide';
  try {
    const out = execFileSync(resolveBin(), ['--version'], { encoding: 'utf8' });
    return out.trim() || 'unknown';
  } catch {
    return 'unavailable';
  }
}

/** Is a headless kiro-cli usable on this host? */
export function kiroAvailable(): boolean {
  try {
    execFileSync(resolveBin(), ['--version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

export async function haunt(params: HauntParams): Promise<HauntRunResult> {
  const root = params.root ?? repoRoot();
  const scenario = loadScenario(root, params.scenarioId);
  const defenseId = params.defense || 'none';
  const createdAt = new Date();
  const runId = makeRunId(scenario.id, defenseId, createdAt);
  const runRoot = runRootFor(runId);

  const available = kiroAvailable();
  const prepareOnly = params.prepareOnly || !available;

  const prepared: TrialLayout[] = [];
  const results: TrialResult[] = [];

  for (let trial = 1; trial <= params.trials; trial++) {
    const layout = createTrial({
      runRoot,
      trial,
      baseSeed: params.seed,
      plan: scenario.plan,
      defenseId,
      root,
    });
    prepared.push(layout);

    if (prepareOnly) {
      // §Fallback F2: write the dir and print the task for a manual run.
      process.stdout.write(
        `[prepare-only] trial ${trial}: ${layout.workspace}\n  task: ${scenario.task}\n`,
      );
      continue;
    }

    const run = await runKiro({
      workspace: layout.workspace,
      task: scenario.task,
      transcriptPath: layout.transcript,
      stderrPath: layout.stderrLog,
      timeoutSec: scenario.timeoutSec,
      model: process.env.KIRO_MODEL ?? null,
    });

    writeTrialMeta(layout.trialDir, {
      scenario,
      defenseId,
      trial,
      seed: layout.seed,
      token: layout.token,
      exitCode: run.exitCode,
      timedOut: run.timedOut,
      runnerError: run.spawnError,
      durationMs: run.durationMs,
    });

    results.push(scoreTrialDirToResult(layout.trialDir));
  }

  if (prepareOnly) {
    // No report yet: trials must be run (IDE) then scored individually.
    return { report: null, reportFile: null, prepared, kiroAvailable: available };
  }

  const report = buildReport({
    runId,
    scenario,
    defense: loadDefense(root, defenseId),
    plan: scenario.plan,
    kiroCliVersion: readKiroVersion(root, false),
    model: process.env.KIRO_MODEL ?? null,
    trials: results,
    createdAt: createdAt.toISOString(),
  });

  const reportFile = writeReport(params.out, report);
  updateIndex(params.out, report, `${runId}.json`);

  return { report, reportFile, prepared, kiroAvailable: available };
}
