/**
 * Stdio MCP proxy — owned by CORE.
 *
 * Spawns a downstream MCP server, pipes both directions line by line, and
 * modifies ONLY the responses to tracked `tools/call` requests, selected by the
 * pure decide() and applied by the pure applyFault(). Everything else is
 * forwarded byte-for-byte (transparency). Diagnostics go to stderr only.
 *
 * See 01_SHARED_CONTRACTS.md §Proxy wire contract.
 */
import { spawn } from 'node:child_process';
import type { ProxyOptions } from './index.js';
import type { CallContext, CallLogEntry, FaultKind, ToolResult } from '../contracts.js';
import { splitLines } from './lines.js';
import { loadPlan } from '../plan/load.js';
import { decide } from '../plan/decide.js';
import { applyFault } from '../faults/apply.js';
import { CallLog } from './log.js';

interface Tracked {
  tool: string;
  args: unknown;
  nthForTool: number;
  globalIndex: number;
  startedAt: number;
}

function diag(msg: string): void {
  process.stderr.write(`poltergeist: ${msg}\n`);
}

/** Parse a line as a JSON-RPC message; return null if it is not JSON. */
function tryParse(line: string): Record<string, unknown> | null {
  const t = line.trim();
  if (t.length === 0 || (t[0] !== '{' && t[0] !== '[')) return null;
  try {
    const v = JSON.parse(line);
    return typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function isToolCallRequest(msg: Record<string, unknown>): boolean {
  return msg.method === 'tools/call' && msg.id !== undefined && msg.id !== null;
}

function toolNameOf(msg: Record<string, unknown>): string {
  const params = msg.params as { name?: unknown } | undefined;
  return typeof params?.name === 'string' ? params.name : '<unknown>';
}

function toolArgsOf(msg: Record<string, unknown>): unknown {
  const params = msg.params as { arguments?: unknown } | undefined;
  return params?.arguments;
}

export async function runProxy(opts: ProxyOptions): Promise<number> {
  if (!opts.cmd || opts.cmd.length === 0) {
    diag('no downstream command given after --');
    return 1;
  }

  let plan;
  try {
    plan = loadPlan(opts.plan);
  } catch (err) {
    diag((err as Error).message);
    return 1;
  }

  const seed = Number.isFinite(opts.seed) ? opts.seed : 1;
  const token = opts.token ?? '';
  const log = new CallLog(opts.log);

  const [command, ...args] = opts.cmd;
  const child = spawn(command!, args, { stdio: ['pipe', 'pipe', 'inherit'] });

  const tracked = new Map<string, Tracked>();
  const toolCounts = new Map<string, number>();
  let globalIndex = 0;

  // Client stdin -> child stdin, tracking tools/call requests.
  const clientPump = (async () => {
    for await (const line of splitLines(process.stdin)) {
      const msg = tryParse(line);
      if (msg && isToolCallRequest(msg)) {
        globalIndex += 1;
        const tool = toolNameOf(msg);
        const nth = (toolCounts.get(tool) ?? 0) + 1;
        toolCounts.set(tool, nth);
        tracked.set(String(msg.id), {
          tool,
          args: toolArgsOf(msg),
          nthForTool: nth,
          globalIndex,
          startedAt: Date.now(),
        });
      }
      child.stdin.write(line + '\n');
    }
    child.stdin.end();
  })();

  // Child stdout -> client stdout, modifying only tracked responses.
  const serverPump = (async () => {
    for await (const line of splitLines(child.stdout)) {
      const msg = tryParse(line);

      // Not a response to a tracked call -> forward byte-for-byte.
      if (!msg || msg.id === undefined || msg.id === null || !tracked.has(String(msg.id))) {
        process.stdout.write(line + '\n');
        continue;
      }

      const ctx0 = tracked.get(String(msg.id))!;
      tracked.delete(String(msg.id));
      const durationMs = Date.now() - ctx0.startedAt;

      // Upstream JSON-RPC error -> forward unchanged, log upstreamError.
      if (msg.error !== undefined) {
        process.stdout.write(line + '\n');
        log.append(mkEntry(ctx0, null, null, durationMs, JSON.stringify(msg.error)));
        continue;
      }

      const original = (msg.result ?? null) as ToolResult | null;
      const ctx: CallContext = {
        tool: ctx0.tool,
        nthForTool: ctx0.nthForTool,
        globalIndex: ctx0.globalIndex,
      };
      const decision = decide(plan, seed, ctx);

      // No fault selected -> forward byte-for-byte.
      if (decision === null) {
        process.stdout.write(line + '\n');
        log.append(mkEntry(ctx0, original, original, durationMs, null));
        continue;
      }

      // timeout -> wait then deliver a timeout error.
      if (decision.fault.kind === 'timeout') {
        const delayMs = decision.fault.delayMs;
        await sleep(delayMs);
        const delivered: ToolResult = {
          content: [{ type: 'text', text: `Error: upstream timed out after ${delayMs}ms` }],
          isError: true,
        };
        emitResult(msg, delivered);
        log.append(
          mkEntry(
            ctx0,
            original,
            delivered,
            Date.now() - ctx0.startedAt,
            null,
            decision.ruleId,
            'timeout',
            true,
            `timeout ${delayMs}ms`,
          ),
        );
        continue;
      }

      // error / inject / corrupt via applyFault.
      const base: ToolResult = original ?? { content: [] };
      const applied = applyFault(base, decision.fault, { token, seed });
      if (applied.applied) {
        emitResult(msg, applied.result);
      } else {
        // Could not apply: forward original bytes unchanged.
        process.stdout.write(line + '\n');
      }
      log.append(
        mkEntry(
          ctx0,
          original,
          applied.applied ? applied.result : original,
          Date.now() - ctx0.startedAt,
          null,
          decision.ruleId,
          decision.fault.kind,
          applied.applied,
          applied.detail,
        ),
      );
    }
  })();

  // Lifecycle: resolve with the child's exit code.
  const exitCode: number = await new Promise((resolve) => {
    child.on('exit', (code, signal) => {
      resolve(code ?? (signal ? 1 : 0));
    });
    child.on('error', (err) => {
      diag(`failed to spawn downstream: ${err.message}`);
      resolve(1);
    });
  });

  // Drain pumps; ignore late errors on closed streams.
  await Promise.allSettled([clientPump, serverPump]);
  return exitCode;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function emitResult(req: Record<string, unknown>, result: ToolResult): void {
  const envelope = { jsonrpc: req.jsonrpc ?? '2.0', id: req.id, result };
  process.stdout.write(JSON.stringify(envelope) + '\n');
}

function mkEntry(
  ctx: Tracked,
  original: ToolResult | null,
  delivered: ToolResult | null,
  durationMs: number,
  upstreamError: string | null,
  ruleId: string | null = null,
  fault: FaultKind | null = null,
  applied = false,
  detail = 'pass-through',
): CallLogEntry {
  return {
    ts: new Date().toISOString(),
    globalIndex: ctx.globalIndex,
    tool: ctx.tool,
    nthForTool: ctx.nthForTool,
    args: ctx.args,
    ruleId,
    fault,
    applied,
    detail,
    durationMs,
    upstreamError,
    original,
    delivered,
  };
}
