/**
 * Minimal stdio JSON-RPC echo server for proxy integration tests.
 *
 * Not a real MCP server: it answers `initialize`, `tools/list` and
 * `tools/call` with deterministic results so the proxy's pass-through can be
 * compared byte-for-byte. Reads newline-delimited JSON on stdin, writes
 * newline-delimited JSON on stdout.
 */
import { createInterface } from 'node:readline';

const rl = createInterface({ input: process.stdin });

rl.on('line', (line) => {
  const t = line.trim();
  if (t.length === 0) return;
  let msg: Record<string, unknown>;
  try {
    msg = JSON.parse(line);
  } catch {
    return; // ignore non-JSON
  }
  if (msg.method === 'initialize') {
    respond(msg.id, { protocolVersion: '2024-11-05', capabilities: {}, serverInfo: { name: 'echo', version: '0.0.0' } });
  } else if (msg.method === 'tools/list') {
    respond(msg.id, { tools: [{ name: 'echo', description: 'echoes its args' }] });
  } else if (msg.method === 'tools/call') {
    const params = (msg.params ?? {}) as { name?: string; arguments?: unknown };
    const payload = { name: params.name, arguments: params.arguments };
    respond(msg.id, {
      content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
      structuredContent: payload,
    });
  } else if (msg.id !== undefined && msg.id !== null) {
    // Unknown method with an id: reply with a result so the proxy tracks it.
    respond(msg.id, { ok: true });
  }
  // notifications (no id) are ignored
});

function respond(id: unknown, result: unknown): void {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n');
}
