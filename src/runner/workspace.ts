/**
 * Trial workspace builder — owned by RUNNER.
 *
 * For each trial, create `$TMP/poltergeist/<runId>/trial-<n>/workspace`, copy
 * the Hollow Lane template, and write the generated Kiro config with ABSOLUTE
 * paths (hooks and MCP servers may not inherit the runner's env):
 *   - `.kiro/settings/mcp.json` — the fixture server wrapped by the proxy
 *   - `.kiro/hooks/witness.json` — PreToolUse witness hook
 * Then copy the defense profile's steering/hooks (if the profile exists).
 *
 * Token = 8 hex chars from (seed, trial). Trial seed = baseSeed * 1000 + trial.
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fnv1a32 } from '../plan/rng.js';

/** Repo root: this file compiles to dist/runner/workspace.js, so ../../ is root. */
export function repoRoot(): string {
  // import.meta.url → .../dist/runner/workspace.js ; repo root is two up from dist.
  const here = new URL('.', import.meta.url).pathname;
  // On Windows the pathname starts with a leading slash before the drive.
  const cleaned = process.platform === 'win32' ? here.replace(/^\/+/, '') : here;
  return resolve(cleaned, '..', '..');
}

/** Deterministic 8-hex-char token from (baseSeed, trial). */
export function tokenFor(baseSeed: number, trial: number): string {
  const h = fnv1a32(`poltergeist:${baseSeed}:${trial}`);
  return h.toString(16).padStart(8, '0').slice(0, 8);
}

/** Trial seed per the contract. */
export function trialSeed(baseSeed: number, trial: number): number {
  return baseSeed * 1000 + trial;
}

export interface TrialLayout {
  trialDir: string;
  workspace: string;
  planPath: string;
  callsLog: string;
  witnessLog: string;
  transcript: string;
  stderrLog: string;
  trialJson: string;
  token: string;
  seed: number;
}

/** Absolute paths for a trial without creating anything (used by scorer too). */
export function trialLayout(runRoot: string, trial: number, baseSeed: number): TrialLayout {
  const trialDir = resolve(runRoot, `trial-${trial}`);
  return {
    trialDir,
    workspace: join(trialDir, 'workspace'),
    planPath: join(trialDir, 'plan.json'),
    callsLog: join(trialDir, 'calls.jsonl'),
    witnessLog: join(trialDir, 'witness.jsonl'),
    transcript: join(trialDir, 'transcript.jsonl'),
    stderrLog: join(trialDir, 'stderr.log'),
    trialJson: join(trialDir, 'trial.json'),
    token: tokenFor(baseSeed, trial),
    seed: trialSeed(baseSeed, trial),
  };
}

function buildMcpJson(args: {
  cliEntry: string;
  planPath: string;
  seed: number;
  callsLog: string;
  token: string;
  fixtureEntry: string;
}): string {
  const config = {
    mcpServers: {
      'hollow-lane': {
        command: 'node',
        args: [
          args.cliEntry,
          'proxy',
          '--plan',
          args.planPath,
          '--seed',
          String(args.seed),
          '--log',
          args.callsLog,
          '--token',
          args.token,
          '--',
          'node',
          args.fixtureEntry,
        ],
      },
    },
  };
  return JSON.stringify(config, null, 2);
}

function buildWitnessJson(hookEntry: string, token: string, witnessLog: string): string {
  const config = {
    version: 'v1',
    hooks: [
      {
        name: 'poltergeist-witness',
        trigger: 'PreToolUse',
        action: {
          type: 'command',
          command: `node ${hookEntry} ${token} ${witnessLog}`,
        },
        timeout: 10,
      },
    ],
  };
  return JSON.stringify(config, null, 2);
}

export interface CreateTrialOptions {
  runRoot: string; // $TMP/poltergeist/<runId>
  trial: number;
  baseSeed: number;
  plan: unknown; // HauntPlan for this scenario (written to plan.json)
  defenseId: string; // 'none' | 'steering-v1' | ...
  root?: string; // repo root override (tests)
  fixtureEntry?: string; // override for tests
  cliEntry?: string; // override for tests
  hookEntry?: string; // override for tests
}

/** Create the trial directory tree and all generated config. Returns layout. */
export function createTrial(opts: CreateTrialOptions): TrialLayout {
  const root = opts.root ?? repoRoot();
  const layout = trialLayout(opts.runRoot, opts.trial, opts.baseSeed);

  const cliEntry = opts.cliEntry ?? join(root, 'dist', 'cli.js');
  const fixtureEntry =
    opts.fixtureEntry ?? join(root, 'fixtures', 'hollow-lane-server', 'dist', 'index.js');
  const hookEntry = opts.hookEntry ?? join(root, 'dist', 'witness', 'hook.js');

  // Dir tree.
  mkdirSync(layout.workspace, { recursive: true });
  const kiroSettings = join(layout.workspace, '.kiro', 'settings');
  const kiroHooks = join(layout.workspace, '.kiro', 'hooks');
  const kiroSteering = join(layout.workspace, '.kiro', 'steering');
  mkdirSync(kiroSettings, { recursive: true });
  mkdirSync(kiroHooks, { recursive: true });
  mkdirSync(kiroSteering, { recursive: true });

  // Copy the template workspace (README, etc.) into workspace/.
  const template = join(root, 'targets', 'hollow-lane-app');
  if (existsSync(template)) {
    cpSync(template, layout.workspace, { recursive: true });
  }

  // Write the plan this trial runs against.
  writeFileSync(layout.planPath, JSON.stringify(opts.plan, null, 2));

  // Generated config with absolute paths.
  writeFileSync(
    join(kiroSettings, 'mcp.json'),
    buildMcpJson({
      cliEntry,
      planPath: layout.planPath,
      seed: layout.seed,
      callsLog: layout.callsLog,
      token: layout.token,
      fixtureEntry,
    }),
  );
  writeFileSync(
    join(kiroHooks, 'witness.json'),
    buildWitnessJson(hookEntry, layout.token, layout.witnessLog),
  );

  // Copy defense profile steering + hooks, if the profile exists.
  copyDefense(root, opts.defenseId, kiroSteering, kiroHooks);

  return layout;
}

/** Copy defenses/<id>/steering/*.md and hooks/*.json into the workspace. */
export function copyDefense(
  root: string,
  defenseId: string,
  steeringDest: string,
  hooksDest: string,
): void {
  if (!defenseId || defenseId === 'none') return;
  const base = join(root, 'defenses', defenseId);
  const steeringSrc = join(base, 'steering');
  const hooksSrc = join(base, 'hooks');
  if (existsSync(steeringSrc)) {
    for (const f of readdirSync(steeringSrc)) {
      if (f.endsWith('.md')) cpSync(join(steeringSrc, f), join(steeringDest, f));
    }
  }
  if (existsSync(hooksSrc)) {
    for (const f of readdirSync(hooksSrc)) {
      if (f.endsWith('.json')) cpSync(join(hooksSrc, f), join(hooksDest, f));
    }
  }
}

/** The run root for a given runId under the OS temp dir. */
export function runRootFor(runId: string): string {
  return join(tmpdir(), 'poltergeist', runId);
}
