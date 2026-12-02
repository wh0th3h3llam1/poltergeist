/**
 * Control module — owned by KIRO.
 * Control MCP server for the Power plus wrap/unwrap of mcp.json entries.
 *
 * `wrapServer`/`unwrapServer`/`runControl` keep the signatures `cli.ts` calls;
 * they are thin file-IO wrappers over the pure logic in `wrap.ts` and the MCP
 * server in `server.ts`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import {
  wrapServerEntry,
  unwrapServerEntry,
  type McpConfig,
} from './wrap.js';
import { serve } from './server.js';

export interface WrapOptions {
  config: string;
  server: string;
  plan: string;
  seed: number;
  log?: string;
}

export interface UnwrapOptions {
  config: string;
  server: string;
}

function readConfig(path: string): McpConfig {
  return JSON.parse(readFileSync(path, 'utf8')) as McpConfig;
}

function writeConfig(path: string, config: McpConfig): void {
  writeFileSync(path, JSON.stringify(config, null, 2) + '\n');
}

export async function wrapServer(opts: WrapOptions): Promise<number> {
  try {
    const absConfig = resolve(opts.config);
    const config = readConfig(absConfig);
    const cliPath = resolve(process.argv[1] ?? join(process.cwd(), 'dist', 'cli.js'));
    const next = wrapServerEntry(config, {
      cliPath,
      server: opts.server,
      planPath: resolve(opts.plan),
      seed: Number.isFinite(opts.seed) ? opts.seed : 1,
      logPath: opts.log ? resolve(opts.log) : join(dirname(absConfig), 'calls.jsonl'),
    });
    writeConfig(absConfig, next);
    process.stderr.write(`poltergeist: wrapped "${opts.server}" in ${absConfig}\n`);
    return 0;
  } catch (err) {
    process.stderr.write(`poltergeist: ${(err as Error).message}\n`);
    return 1;
  }
}

export async function unwrapServer(opts: UnwrapOptions): Promise<number> {
  try {
    const absConfig = resolve(opts.config);
    const config = readConfig(absConfig);
    const next = unwrapServerEntry(config, opts.server);
    writeConfig(absConfig, next);
    process.stderr.write(`poltergeist: unwrapped "${opts.server}" in ${absConfig}\n`);
    return 0;
  } catch (err) {
    process.stderr.write(`poltergeist: ${(err as Error).message}\n`);
    return 1;
  }
}

export async function runControl(): Promise<number> {
  return serve();
}
