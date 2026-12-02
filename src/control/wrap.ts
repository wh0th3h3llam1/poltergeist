/**
 * Wrap / unwrap mcp.json server entries — owned by KIRO.
 *
 * `wrapServerEntry` rewrites one `mcpServers` entry so the server runs behind
 * the Poltergeist proxy, stashing the untouched original under the reserved key
 * `x-poltergeist-original`. `unwrapServerEntry` restores that original exactly,
 * so `unwrap(wrap(config))` deep-equals `config` (property P10).
 *
 * These functions are pure: they take and return plain config objects and never
 * touch the filesystem. The CLI's file-IO wrappers live in `index.ts`.
 *
 * See 01_SHARED_CONTRACTS.md §Contracts (wrap_server output format).
 */

/** Reserved key under which wrap stashes the untouched original entry. */
export const ORIGINAL_KEY = 'x-poltergeist-original';

/** A single stdio MCP server entry, as it appears under `mcpServers`. */
export interface McpServerEntry {
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  [k: string]: unknown;
}

/** An mcp.json-shaped config. Only `mcpServers` is meaningful to us. */
export interface McpConfig {
  mcpServers?: Record<string, McpServerEntry>;
  [k: string]: unknown;
}

export interface WrapParams {
  /** Absolute path to the built CLI entry, e.g. `<abs>/dist/cli.js`. */
  cliPath: string;
  /** Server name (key under `mcpServers`) to wrap. */
  server: string;
  /** Path to the haunt plan JSON. */
  planPath: string;
  /** Deterministic seed. */
  seed: number;
  /** Call-log output path. */
  logPath: string;
}

/** True when the entry is already wrapped by Poltergeist. */
export function isWrapped(entry: McpServerEntry | undefined): boolean {
  return !!entry && Object.prototype.hasOwnProperty.call(entry, ORIGINAL_KEY);
}

/**
 * Return a new config with `params.server` rewritten to run behind the proxy.
 * Does not mutate the input. Throws if the server is missing or already wrapped
 * (P12: wrapping twice is rejected, so no double proxy).
 */
export function wrapServerEntry(config: McpConfig, params: WrapParams): McpConfig {
  const servers = config.mcpServers;
  if (!servers || !Object.prototype.hasOwnProperty.call(servers, params.server)) {
    throw new Error(`server "${params.server}" not found in config`);
  }
  const original = servers[params.server]!;
  if (isWrapped(original)) {
    throw new Error(`server "${params.server}" is already wrapped`);
  }

  const origCommand = typeof original.command === 'string' ? original.command : '';
  const origArgs = Array.isArray(original.args) ? original.args : [];

  const wrapped: McpServerEntry = {
    command: 'node',
    args: [
      params.cliPath,
      'proxy',
      '--plan',
      params.planPath,
      '--seed',
      String(params.seed),
      '--log',
      params.logPath,
      '--',
      origCommand,
      ...origArgs,
    ],
    // Preserve the original env so the downstream server still gets it.
    ...(original.env !== undefined ? { env: original.env } : {}),
    [ORIGINAL_KEY]: original,
  };

  return {
    ...config,
    mcpServers: { ...servers, [params.server]: wrapped },
  };
}

/**
 * Return a new config with `server` restored to its stashed original, exactly.
 * Does not mutate the input. Throws if the server is missing or not wrapped.
 */
export function unwrapServerEntry(config: McpConfig, server: string): McpConfig {
  const servers = config.mcpServers;
  if (!servers || !Object.prototype.hasOwnProperty.call(servers, server)) {
    throw new Error(`server "${server}" not found in config`);
  }
  const entry = servers[server]!;
  if (!isWrapped(entry)) {
    throw new Error(`server "${server}" is not wrapped`);
  }
  const original = entry[ORIGINAL_KEY] as McpServerEntry;
  return {
    ...config,
    mcpServers: { ...servers, [server]: original },
  };
}
