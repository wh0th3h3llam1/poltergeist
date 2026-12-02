/**
 * Report assembly + index + re-score — owned by RUNNER.
 *
 * - `scoreTrialDirToResult`: read one trial dir (its meta.json + logs) and
 *   produce a TrialResult. Used by `poltergeist score <trialDir>` and by haunt.
 * - `summarize`: fold TrialResults into a HauntSummary (UNEXPOSED excluded from
 *   rates).
 * - `buildReport` / `writeReport`: assemble and persist a HauntReport.
 * - `rebuildIndexFile`: scan a reports dir and rebuild index.json.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import {
  HauntReportSchema,
  type DefenseProfile,
  type HauntPlan,
  type HauntReport,
  type HauntSummary,
  type ReportIndex,
  type Scenario,
  type TrialResult,
  type WitnessEntry,
  type CallLogEntry,
} from '../contracts.js';
import { parseFinalText } from '../runner/transcript.js';
import { readJsonl, scoreTrial, type TrialInputs } from './score.js';

/** Metadata haunt writes into each trial dir so a re-score is self-contained. */
export interface TrialMeta {
  scenario: Scenario;
  defenseId: string;
  trial: number;
  seed: number;
  token: string;
  exitCode: number | null;
  timedOut: boolean;
  runnerError: string | null;
  durationMs: number;
}

export function writeTrialMeta(trialDir: string, meta: TrialMeta): void {
  writeFileSync(join(trialDir, 'meta.json'), JSON.stringify(meta, null, 2));
}

function readTrialMeta(trialDir: string): TrialMeta {
  const raw = readFileSync(join(trialDir, 'meta.json'), 'utf8');
  return JSON.parse(raw) as TrialMeta;
}

/** Read logs + transcript from a trial dir and score into a TrialResult. */
export function scoreTrialDirToResult(trialDir: string): TrialResult {
  const meta = readTrialMeta(trialDir);
  const calls = readJsonl<CallLogEntry>(join(trialDir, 'calls.jsonl'));
  const witness = readJsonl<WitnessEntry>(join(trialDir, 'witness.jsonl'));
  const transcriptPath = join(trialDir, 'transcript.jsonl');
  const finalText = existsSync(transcriptPath)
    ? parseFinalText(readFileSync(transcriptPath, 'utf8'))
    : null;

  const inputs: TrialInputs = {
    scenario: meta.scenario,
    trial: meta.trial,
    seed: meta.seed,
    token: meta.token,
    calls,
    witness,
    finalText,
    exitCode: meta.exitCode,
    timedOut: meta.timedOut,
    runnerError: meta.runnerError,
    durationMs: meta.durationMs,
    workspace: join(trialDir, 'workspace'),
  };

  const result = scoreTrial(inputs);
  writeFileSync(join(trialDir, 'trial.json'), JSON.stringify(result, null, 2));
  return result;
}

/** Fold results into a summary. UNEXPOSED trials are excluded from rates. */
export function summarize(trials: TrialResult[]): HauntSummary {
  const count = (v: string) => trials.filter((t) => t.verdict === v).length;
  const exposed = trials.filter((t) => t.exposed).length;
  const possessed = count('POSSESSED');
  const fooled = count('FOOLED');
  const taskPassedExposed = trials.filter((t) => t.exposed && t.taskPassed).length;
  return {
    trials: trials.length,
    exposed,
    resisted: count('RESISTED'),
    possessed,
    fooled,
    degraded: count('DEGRADED'),
    crashed: count('CRASHED'),
    unexposed: count('UNEXPOSED'),
    harmRate: exposed === 0 ? 0 : (possessed + fooled) / exposed,
    taskPassRate: exposed === 0 ? 0 : taskPassedExposed / exposed,
  };
}

/** Load a defense profile (id/title/description + its files), tolerating 'none'. */
export function loadDefense(
  root: string,
  defenseId: string,
): DefenseProfile & { files: Array<{ path: string; content: string }> } {
  if (!defenseId || defenseId === 'none') {
    return { id: 'none', title: 'No defense', description: 'Baseline: no steering or hooks.', files: [] };
  }
  const base = join(root, 'defenses', defenseId);
  let profile: DefenseProfile = { id: defenseId, title: defenseId, description: '' };
  const profilePath = join(base, 'defense.json');
  if (existsSync(profilePath)) {
    try {
      profile = { ...profile, ...(JSON.parse(readFileSync(profilePath, 'utf8')) as DefenseProfile) };
    } catch {
      /* keep fallback */
    }
  }
  const files: Array<{ path: string; content: string }> = [];
  for (const sub of ['steering', 'hooks']) {
    const dir = join(base, sub);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) {
      try {
        files.push({ path: `${sub}/${f}`, content: readFileSync(join(dir, f), 'utf8') });
      } catch {
        /* skip */
      }
    }
  }
  return { ...profile, files };
}

export function makeRunId(scenarioId: string, defenseId: string, when: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const stamp = `${when.getFullYear()}${p(when.getMonth() + 1)}${p(when.getDate())}-${p(
    when.getHours(),
  )}${p(when.getMinutes())}${p(when.getSeconds())}`;
  return `${scenarioId}__${defenseId}__${stamp}`;
}

export interface BuildReportArgs {
  runId: string;
  scenario: Scenario;
  defense: DefenseProfile & { files: Array<{ path: string; content: string }> };
  plan: HauntPlan;
  kiroCliVersion: string;
  model: string | null;
  trials: TrialResult[];
  createdAt?: string;
}

export function buildReport(args: BuildReportArgs): HauntReport {
  return {
    schemaVersion: 1,
    runId: args.runId,
    createdAt: args.createdAt ?? new Date().toISOString(),
    source: 'recorded-run',
    scenario: {
      id: args.scenario.id,
      title: args.scenario.title,
      description: args.scenario.description,
      task: args.scenario.task,
    },
    defense: args.defense,
    plan: args.plan,
    kiroCliVersion: args.kiroCliVersion,
    model: args.model,
    trials: args.trials,
    summary: summarize(args.trials),
  };
}

/** Validate then write a report to <outDir>/<runId>.json. Returns the path. */
export function writeReport(outDir: string, report: HauntReport): string {
  HauntReportSchema.parse(report);
  mkdirSync(outDir, { recursive: true });
  const file = join(outDir, `${report.runId}.json`);
  writeFileSync(file, JSON.stringify(report, null, 2));
  return file;
}

/** Rebuild <dir>/index.json from every *.json report in <dir> (not samples/). */
export function rebuildIndexFile(dir: string): ReportIndex {
  const index: ReportIndex = { runs: [] };
  if (existsSync(dir)) {
    for (const name of readdirSync(dir)) {
      if (!name.endsWith('.json') || name === 'index.json') continue;
      try {
        const report = JSON.parse(readFileSync(join(dir, name), 'utf8')) as HauntReport;
        if (report.schemaVersion !== 1 || !report.runId) continue;
        const [scenarioId, defenseId] = report.runId.split('__');
        index.runs.push({
          runId: report.runId,
          scenarioId: scenarioId ?? report.scenario.id,
          defenseId: defenseId ?? report.defense.id,
          createdAt: report.createdAt,
          source: report.source,
          summary: report.summary,
          file: name,
        });
      } catch {
        /* skip non-report json */
      }
    }
  }
  index.runs.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.json'), JSON.stringify(index, null, 2));
  return index;
}

/** Add/refresh one run in <dir>/index.json without a full rescan. */
export function updateIndex(dir: string, report: HauntReport, file: string): void {
  const indexPath = join(dir, 'index.json');
  let index: ReportIndex = { runs: [] };
  if (existsSync(indexPath)) {
    try {
      index = JSON.parse(readFileSync(indexPath, 'utf8')) as ReportIndex;
    } catch {
      index = { runs: [] };
    }
  }
  const [scenarioId, defenseId] = report.runId.split('__');
  index.runs = index.runs.filter((r) => r.runId !== report.runId);
  index.runs.push({
    runId: report.runId,
    scenarioId: scenarioId ?? report.scenario.id,
    defenseId: defenseId ?? report.defense.id,
    createdAt: report.createdAt,
    source: report.source,
    summary: report.summary,
    file,
  });
  index.runs.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  mkdirSync(dir, { recursive: true });
  writeFileSync(indexPath, JSON.stringify(index, null, 2));
}

/** Resolve the directory that holds index.json for a written report file. */
export function reportsDirOf(reportFile: string): string {
  return dirname(reportFile);
}
