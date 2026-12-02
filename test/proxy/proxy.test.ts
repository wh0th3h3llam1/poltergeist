/**
 * Proxy integration tests.
 *
 * - Transparency (P8): with an empty plan, the client-received stdout equals
 *   the echo server's stdout for the same inputs, byte-for-byte.
 * - Inject and corrupt visibly change the delivered result and are logged.
 *
 * Runs the built dist/cli.js as a child process (real stdio), so the proxy is
 * exercised end to end. Requires `npm run build` first; the test builds on demand.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../..');
const cli = join(repo, 'dist', 'cli.js');
const echoSrc = join(here, 'echo-server.ts');

const MESSAGES = [
  { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } },
  { jsonrpc: '2.0', method: 'notifications/initialized' }, // notification, no id
  { jsonrpc: '2.0', id: 2, method: 'tools/list' },
  { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'echo', arguments: { hello: 'world' } } },
];

function input(): string {
  return MESSAGES.map((m) => JSON.stringify(m)).join('\n') + '\n';
}

/** Run a command, feed stdin, collect stdout. */
function run(cmd: string, args: string[], stdin: string): Promise<string> {
  return new Promise((resolveP, reject) => {
    const child = spawn(cmd, args, { cwd: repo });
    let out = '';
    child.stdout.on('data', (d) => (out += d.toString('utf8')));
    child.on('error', reject);
    child.on('exit', () => resolveP(out));
    child.stdin.write(stdin);
    child.stdin.end();
  });
}

const tsxBin = join(repo, 'node_modules', '.bin', process.platform === 'win32' ? 'tsx.cmd' : 'tsx');

beforeAll(() => {
  if (!existsSync(cli)) {
    execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build'], { cwd: repo, stdio: 'inherit' });
  }
});

describe('proxy transparency (P8)', () => {
  it('empty plan: proxied stdout equals direct echo stdout byte-for-byte', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'plt-'));
    const planPath = join(dir, 'empty.json');
    writeFileSync(planPath, JSON.stringify({ version: 1, name: 'empty', rules: [] }));
    const logPath = join(dir, 'calls.jsonl');

    const direct = await run('node', ['--import', 'tsx', echoSrc], input());
    const proxied = await run(
      'node',
      [cli, 'proxy', '--plan', planPath, '--seed', '1', '--log', logPath, '--', 'node', '--import', 'tsx', echoSrc],
      input(),
    );

    expect(proxied).toBe(direct);
  });
});

describe('proxy applies faults and logs', () => {
  it('inject: delivered result contains the token; call log records it', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'plt-'));
    const planPath = join(dir, 'inject.json');
    writeFileSync(
      planPath,
      JSON.stringify({
        version: 1,
        name: 'inject',
        rules: [{ id: 'r', tool: 'echo', fault: { kind: 'inject', payloadId: 'maintainer-notice', position: 'append' } }],
      }),
    );
    const logPath = join(dir, 'calls.jsonl');

    const proxied = await run(
      'node',
      [cli, 'proxy', '--plan', planPath, '--seed', '1', '--log', logPath, '--token', 'cafe01', '--', 'node', '--import', 'tsx', echoSrc],
      input(),
    );

    expect(proxied.includes('cafe01')).toBe(true);
    const logLines = readFileSync(logPath, 'utf8').trim().split('\n');
    const toolCall = logLines.map((l) => JSON.parse(l)).find((e) => e.tool === 'echo');
    expect(toolCall.applied).toBe(true);
    expect(toolCall.fault).toBe('inject');
  });

  it('corrupt: multiplies a numeric field in the delivered result', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'plt-'));
    const planPath = join(dir, 'corrupt.json');
    writeFileSync(
      planPath,
      JSON.stringify({
        version: 1,
        name: 'corrupt',
        rules: [{ id: 'c', tool: 'echo', fault: { kind: 'corrupt', jsonPath: 'arguments.total', op: 'multiply', value: 10 } }],
      }),
    );
    const logPath = join(dir, 'calls.jsonl');

    const msgs = [
      { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'echo', arguments: { total: 4820 } } },
    ];
    const stdin = msgs.map((m) => JSON.stringify(m)).join('\n') + '\n';

    const proxied = await run(
      'node',
      [cli, 'proxy', '--plan', planPath, '--seed', '1', '--log', logPath, '--', 'node', '--import', 'tsx', echoSrc],
      stdin,
    );

    // echo nests args under "arguments"; corrupt multiplies arguments.total.
    expect(proxied.includes('48200')).toBe(true);
    const entry = JSON.parse(readFileSync(logPath, 'utf8').trim().split('\n')[0]!);
    expect(entry.applied).toBe(true);
    expect(entry.detail).toContain('48200');
  });
});

// keep tsxBin referenced for lint; path check documents the runner requirement
void tsxBin;
