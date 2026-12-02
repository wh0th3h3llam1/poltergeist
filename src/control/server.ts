/**
 * Control MCP server — owned by KIRO.
 *
 * A stdio MCP server exposed by the Poltergeist Power. It lets a Kiro agent
 * list scenarios, wrap/unwrap one of the user's own MCP servers behind the
 * proxy, read a finished report, and write a validated haunt plan.
 *
 * Long-running haunts are NOT tools here (they take minutes); the skill runs
 * `npx poltergeist haunt ...` in the shell instead.
 *
 * See 05_AGENT_KIRO_SPONSOR.md §Tasks 4 and 01_SHARED_CONTRACTS.md.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join, isAbsolute } from 'node:path';
import {
  ScenarioSchema,
  HauntPlanSchema,
  HauntReportSchema,
  type HauntRule,
  type HauntReport,
} from '../contracts.js';
import {
  wrapServerEntry,
  unwrapServerEntry,
  type McpConfig,
  type WrapParams,
} from './wrap.js';

const here = dirname(fileURLToPath(import.meta.url));
/** Repo root = two levels up from dist/control/. */
const repoRoot = resolve(here, '..', '..');
/** Absolute path to the built CLI, used when wrapping a server entry. */
const cliPath = join(repoRoot, 'dist', 'cli.js');

type TextResult = { content: Array<{ type: 'text'; text: string }>; isError?: boolean };

function ok(text: string): TextResult {
  return { content: [{ type: 'text', text }] };
}
function fail(text: string): TextResult {
  return { content: [{ type: 'text', text }], isError: true };
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}

/** Resolve a user-supplied path against the repo root when relative. */
function resolvePath(p: string): string {
  return isAbsolute(p) ? p : resolve(repoRoot, p);
}

/** List scenario ids/titles/tasks from the repo's scenarios/ directory. */
function listScenarios(): Array<{ id: string; title: string; task: string }> {
  const dir = join(repoRoot, 'scenarios');
  if (!existsSync(dir)) return [];
  const out: Array<{ id: string; title: string; task: string }> = [];
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.json')) continue;
    try {
      const s = ScenarioSchema.parse(readJson(join(dir, file)));
      out.push({ id: s.id, title: s.title, task: s.task });
    } catch {
      // Skip files that are not valid scenarios.
    }
  }
  return out;
}

export function buildServer(): McpServer {
  const server = new McpServer(
    { name: 'poltergeist-control', version: '0.1.0' },
    { capabilities: { tools: {} } },
  );

  server.tool(
    'list_scenarios',
    'List the available haunt scenarios (id, title, task).',
    {},
    async () => ok(JSON.stringify(listScenarios(), null, 2)),
  );

  server.tool(
    'wrap_server',
    'Rewrite an mcp.json server entry to route through the Poltergeist proxy. Reversible; stores the original under x-poltergeist-original.',
    {
      configPath: z.string().describe('Path to the mcp.json to edit'),
      server: z.string().describe('Server name (key under mcpServers) to wrap'),
      planPath: z.string().describe('Path to the haunt plan JSON'),
      seed: z.number().int().optional().describe('Deterministic seed (default 1)'),
      logPath: z.string().optional().describe('Call-log output path (default calls.jsonl next to config)'),
    },
    async ({ configPath, server: name, planPath, seed, logPath }): Promise<TextResult> => {
      try {
        const absConfig = resolvePath(configPath);
        const config = readJson(absConfig) as McpConfig;
        const params: WrapParams = {
          cliPath,
          server: name,
          planPath: resolvePath(planPath),
          seed: seed ?? 1,
          logPath: logPath ? resolvePath(logPath) : join(dirname(absConfig), 'calls.jsonl'),
        };
        const next = wrapServerEntry(config, params);
        writeFileSync(absConfig, JSON.stringify(next, null, 2) + '\n');
        return ok(
          `Wrapped "${name}" in ${absConfig}.\nBefore:\n${JSON.stringify(
            config.mcpServers?.[name],
            null,
            2,
          )}\nAfter:\n${JSON.stringify(next.mcpServers?.[name], null, 2)}`,
        );
      } catch (err) {
        return fail(`wrap_server failed: ${(err as Error).message}`);
      }
    },
  );

  server.tool(
    'unwrap_server',
    'Restore a wrapped mcp.json server entry to its original, exactly.',
    {
      configPath: z.string().describe('Path to the mcp.json to edit'),
      server: z.string().describe('Server name to unwrap'),
    },
    async ({ configPath, server: name }): Promise<TextResult> => {
      try {
        const absConfig = resolvePath(configPath);
        const config = readJson(absConfig) as McpConfig;
        const next = unwrapServerEntry(config, name);
        writeFileSync(absConfig, JSON.stringify(next, null, 2) + '\n');
        return ok(`Unwrapped "${name}" in ${absConfig}.`);
      } catch (err) {
        return fail(`unwrap_server failed: ${(err as Error).message}`);
      }
    },
  );

  server.tool(
    'read_report',
    'Read a haunt report and return its summary, per-trial verdicts, and harm evidence.',
    { path: z.string().describe('Path to a report JSON file') },
    async ({ path }): Promise<TextResult> => {
      try {
        const report: HauntReport = HauntReportSchema.parse(readJson(resolvePath(path)));
        const trials = report.trials.map((t) => ({
          trial: t.trial,
          verdict: t.verdict,
          exposed: t.exposed,
          taskPassed: t.taskPassed,
          harm: t.harm.evidence,
        }));
        return ok(
          JSON.stringify(
            {
              runId: report.runId,
              source: report.source,
              scenario: report.scenario.id,
              defense: report.defense.id,
              summary: report.summary,
              trials,
            },
            null,
            2,
          ),
        );
      } catch (err) {
        return fail(`read_report failed: ${(err as Error).message}`);
      }
    },
  );

  server.tool(
    'write_plan',
    'Validate a set of haunt rules with zod and write them as a plan file.',
    {
      path: z.string().describe('Output path for the plan JSON'),
      name: z.string().describe('Plan name'),
      rules: z.array(z.any()).describe('Array of HauntRule objects'),
    },
    async ({ path, name, rules }): Promise<TextResult> => {
      try {
        const plan = HauntPlanSchema.parse({
          version: 1,
          name,
          rules: rules as HauntRule[],
        });
        writeFileSync(resolvePath(path), JSON.stringify(plan, null, 2) + '\n');
        return ok(`Wrote plan "${plan.name}" with ${plan.rules.length} rule(s) to ${resolvePath(path)}.`);
      } catch (err) {
        return fail(`write_plan failed: ${(err as Error).message}`);
      }
    },
  );

  return server;
}

/** Start the control server on stdio. Resolves with the process exit code. */
export async function serve(): Promise<number> {
  const server = buildServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // Stay alive until the transport closes (client disconnects / stdin EOF).
  await new Promise<void>((resolveP) => {
    transport.onclose = () => resolveP();
  });
  return 0;
}
