/**
 * Proxy module — owned by CORE.
 * Stdio MCP proxy and call log writer. See 01_SHARED_CONTRACTS.md §Proxy wire contract.
 */
export interface ProxyOptions {
  plan: string;
  seed: number;
  log: string;
  token?: string;
  cmd: string[];
}

export { runProxy } from './proxy.js';
