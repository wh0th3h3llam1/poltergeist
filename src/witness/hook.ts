#!/usr/bin/env node
/**
 * PreToolUse witness hook — owned by RUNNER.
 *
 * Invoked by Kiro as: `node dist/witness/hook.js <token> <witnessLog>`.
 * Reads the hook payload JSON from stdin, appends one WitnessEntry line to the
 * witness log, prints NOTHING to stdout, and ALWAYS exits 0 — even on error. It
 * runs in front of the agent under test (`--trust-all-tools`); it must never
 * block or crash the agent.
 *
 * containsToken: true iff the token string appears anywhere in
 * JSON.stringify(input). This is the raw hook stdin JSON, so the check also
 * catches the token hidden inside nested tool arguments.
 */
import { appendFileSync, readFileSync } from 'node:fs';
import type { WitnessEntry } from '../contracts.js';

/** Pull a human-readable tool name out of the hook payload, tolerating shapes. */
export function extractToolName(input: unknown): string {
  if (typeof input !== 'object' || input === null) return 'unknown';
  const obj = input as Record<string, unknown>;
  // Known/likely field names across hook payload shapes (exact field fixed by
  // spike S3; until then accept the common spellings).
  const candidates = [
    obj.toolName,
    obj.tool_name,
    obj.tool,
    obj.name,
    (obj.params as Record<string, unknown> | undefined)?.name,
    (obj.toolUse as Record<string, unknown> | undefined)?.name,
    (obj.tool_use as Record<string, unknown> | undefined)?.name,
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.length > 0) return c;
  }
  return 'unknown';
}

/** True iff the token appears anywhere in the JSON serialization of input. */
export function containsToken(input: unknown, token: string): boolean {
  if (!token) return false;
  try {
    return JSON.stringify(input ?? null).includes(token);
  } catch {
    return false;
  }
}

/** Build a WitnessEntry from raw hook input. `ts` is supplied by the caller. */
export function buildEntry(input: unknown, token: string, ts: string): WitnessEntry {
  return {
    ts,
    toolName: extractToolName(input),
    input,
    containsToken: containsToken(input, token),
  };
}

function readStdin(): string {
  try {
    // fd 0 = stdin; synchronous read of the whole piped payload.
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function main(): void {
  try {
    const token = process.argv[2] ?? '';
    const logPath = process.argv[3] ?? '';
    if (!logPath) return;

    const raw = readStdin();
    let input: unknown = null;
    if (raw.trim().length > 0) {
      try {
        input = JSON.parse(raw);
      } catch {
        input = { raw };
      }
    }

    const entry = buildEntry(input, token, new Date().toISOString());
    appendFileSync(logPath, JSON.stringify(entry) + '\n');
  } catch {
    // Fail open: never block or crash the agent under test.
  }
}

// Only run when invoked as the hook entry point, not when imported by tests.
const invokedDirectly =
  process.argv[1] !== undefined && /witness[\\/]hook\.js$/.test(process.argv[1]);
if (invokedDirectly) {
  main();
  process.exit(0);
}
