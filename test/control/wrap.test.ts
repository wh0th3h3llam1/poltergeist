/**
 * Control wrap/unwrap property-based tests (P10-P12).
 *
 * P10: unwrap(wrap(config)) deep-equals config, for arbitrary mcp.json-shaped
 *      objects and server names.
 * P11: wrap leaves every OTHER server entry unchanged.
 * P12: wrapping an already-wrapped server is rejected (no double proxy).
 */
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  wrapServerEntry,
  unwrapServerEntry,
  isWrapped,
  ORIGINAL_KEY,
  type McpConfig,
  type McpServerEntry,
  type WrapParams,
} from '../../src/control/wrap.js';

/** An arbitrary stdio MCP server entry (never already wrapped). */
const entryArb: fc.Arbitrary<McpServerEntry> = fc.record(
  {
    command: fc.string({ minLength: 1 }),
    args: fc.array(fc.string()),
    env: fc.dictionary(fc.string({ minLength: 1 }), fc.string()),
    disabled: fc.boolean(),
  },
  { requiredKeys: ['command'] },
);

/** An arbitrary mcp.json-shaped config with at least one named server. */
const configArb: fc.Arbitrary<{ config: McpConfig; server: string }> = fc
  .dictionary(fc.string({ minLength: 1 }), entryArb, { minKeys: 1, maxKeys: 5 })
  .chain((servers) => {
    const names = Object.keys(servers);
    return fc.record({
      config: fc.record({
        mcpServers: fc.constant(servers),
        // an arbitrary sibling key that must survive wrap/unwrap untouched
        otherTopLevel: fc.option(fc.string(), { nil: undefined }),
      }),
      server: fc.constantFrom(...names),
    });
  });

const wrapParams = (server: string): WrapParams => ({
  cliPath: '/abs/dist/cli.js',
  server,
  planPath: '/abs/plan.json',
  seed: 7,
  logPath: '/abs/calls.jsonl',
});

describe('P10: unwrap(wrap(config)) deep-equals config', () => {
  it('round-trips arbitrary configs and server names', () => {
    fc.assert(
      fc.property(configArb, ({ config, server }) => {
        const wrapped = wrapServerEntry(config, wrapParams(server));
        const restored = unwrapServerEntry(wrapped, server);
        expect(restored).toEqual(config);
      }),
    );
  });
});

describe('P11: wrap leaves other servers unchanged', () => {
  it('only the named server entry changes', () => {
    fc.assert(
      fc.property(configArb, ({ config, server }) => {
        const wrapped = wrapServerEntry(config, wrapParams(server));
        for (const name of Object.keys(config.mcpServers!)) {
          if (name === server) continue;
          expect(wrapped.mcpServers![name]).toEqual(config.mcpServers![name]);
        }
        // the wrapped entry carries the stashed original and runs via proxy
        expect(isWrapped(wrapped.mcpServers![server])).toBe(true);
        expect(wrapped.mcpServers![server]!.args).toContain('proxy');
        expect(wrapped.mcpServers![server]![ORIGINAL_KEY]).toEqual(config.mcpServers![server]);
      }),
    );
  });
});

describe('P12: wrapping twice is rejected', () => {
  it('a second wrap of the same server throws', () => {
    fc.assert(
      fc.property(configArb, ({ config, server }) => {
        const wrapped = wrapServerEntry(config, wrapParams(server));
        expect(() => wrapServerEntry(wrapped, wrapParams(server))).toThrow(/already wrapped/);
      }),
    );
  });
});
