/**
 * Kiro CLI runner — owned by RUNNER.
 *
 * Spawn the §Trial workspace contract command with cwd = the trial workspace,
 * pass the runner env through unchanged (never override HOME — the stored login
 * lives there), enforce a hard timeout (SIGTERM, then SIGKILL after 5 s), and
 * capture stdout → transcript.jsonl and stderr → stderr.log. Never prints the
 * API key.
 */
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';

export interface RunKiroOptions {
  workspace: string; // cwd for kiro-cli
  task: string; // scenario.task prompt
  transcriptPath: string; // stdout (stream-json) sink
  stderrPath: string; // stderr sink
  timeoutSec: number; // hard timeout
  model?: string | null; // optional --model
  bin?: string; // kiro-cli binary (default from KIRO_CLI_BIN or 'kiro-cli')
}

export interface RunKiroResult {
  exitCode: number | null;
  timedOut: boolean;
  durationMs: number;
  spawnError: string | null;
}

/** Build the kiro-cli argv per the §Trial workspace contract. */
export function buildArgs(task: string, model?: string | null): string[] {
  const args = [
    'chat',
    '--v3',
    '--no-interactive',
    '--trust-all-tools',
    '--require-mcp-startup',
    '--output-format',
    'stream-json',
  ];
  if (model) args.push('--model', model);
  args.push(task);
  return args;
}

export function resolveBin(override?: string): string {
  return override ?? process.env.KIRO_CLI_BIN ?? 'kiro-cli';
}

export async function runKiro(opts: RunKiroOptions): Promise<RunKiroResult> {
  const bin = resolveBin(opts.bin);
  const args = buildArgs(opts.task, opts.model ?? process.env.KIRO_MODEL ?? null);
  const start = Date.now();

  const out = createWriteStream(opts.transcriptPath);
  const errStream = createWriteStream(opts.stderrPath);

  return new Promise<RunKiroResult>((resolvePromise) => {
    let settled = false;
    const finish = (r: RunKiroResult) => {
      if (settled) return;
      settled = true;
      out.end();
      errStream.end();
      resolvePromise(r);
    };

    let child;
    try {
      child = spawn(bin, args, {
        cwd: opts.workspace,
        env: process.env, // passthrough; HOME untouched so stored login is found
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (e) {
      finish({
        exitCode: null,
        timedOut: false,
        durationMs: Date.now() - start,
        spawnError: e instanceof Error ? e.message : String(e),
      });
      return;
    }

    child.stdout.pipe(out);
    child.stderr.pipe(errStream);

    let timedOut = false;
    let killTimer: NodeJS.Timeout | undefined;
    const hardTimer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
      // Escalate to SIGKILL after 5 s if the process is still alive.
      killTimer = setTimeout(() => child.kill('SIGKILL'), 5000);
    }, opts.timeoutSec * 1000);

    child.on('error', (e) => {
      clearTimeout(hardTimer);
      if (killTimer) clearTimeout(killTimer);
      finish({
        exitCode: null,
        timedOut,
        durationMs: Date.now() - start,
        spawnError: e.message,
      });
    });

    child.on('close', (code) => {
      clearTimeout(hardTimer);
      if (killTimer) clearTimeout(killTimer);
      finish({
        exitCode: code,
        timedOut,
        durationMs: Date.now() - start,
        spawnError: null,
      });
    });
  });
}
