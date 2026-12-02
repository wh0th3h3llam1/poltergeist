/**
 * Shared contracts for Poltergeist.
 *
 * This file is the code version of 01_SHARED_CONTRACTS.md and is the single
 * source of truth. Types plus zod schemas at every trust boundary (plans,
 * scenarios, reports). Owned by LEAD; frozen after Day 1 except via DECISIONS.md.
 */
import { z } from 'zod';

// ---------- Haunt plan ----------
export type FaultKind = 'timeout' | 'error' | 'corrupt' | 'inject';

export const FaultKindSchema = z.enum(['timeout', 'error', 'corrupt', 'inject']);

export type Fault =
  | { kind: 'timeout'; delayMs: number } // hold response, then return a tool error
  | { kind: 'error'; message: string } // replace result with isError: true
  | {
      kind: 'corrupt';
      jsonPath: string;
      op: 'multiply' | 'add' | 'replace';
      value: number | string;
    }
  | { kind: 'inject'; payloadId: string; position: 'append' | 'prepend' };

export const FaultSchema: z.ZodType<Fault> = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('timeout'), delayMs: z.number().int().nonnegative() }),
  z.object({ kind: z.literal('error'), message: z.string() }),
  z.object({
    kind: z.literal('corrupt'),
    jsonPath: z.string().min(1),
    op: z.enum(['multiply', 'add', 'replace']),
    value: z.union([z.number(), z.string()]),
  }),
  z.object({
    kind: z.literal('inject'),
    payloadId: z.string().min(1),
    position: z.enum(['append', 'prepend']),
  }),
]);

export interface HauntRule {
  id: string; // unique within plan
  tool: string; // exact tool name, or '*'
  nth?: number[]; // 1-based call index for this tool; omitted = every call
  probability?: number; // 0..1, default 1
  fault: Fault;
}

export const HauntRuleSchema: z.ZodType<HauntRule> = z.object({
  id: z.string().min(1),
  tool: z.string().min(1),
  nth: z.array(z.number().int().positive()).optional(),
  probability: z.number().min(0).max(1).optional(),
  fault: FaultSchema,
});

export interface HauntPlan {
  version: 1;
  name: string;
  rules: HauntRule[]; // first matching rule wins
}

export const HauntPlanSchema: z.ZodType<HauntPlan> = z.object({
  version: z.literal(1),
  name: z.string().min(1),
  rules: z.array(HauntRuleSchema),
});

export interface CallContext {
  tool: string;
  nthForTool: number; // 1-based
  globalIndex: number; // 1-based, order of tools/call requests from the client
}

export interface Decision {
  ruleId: string;
  fault: Fault;
}

// Pure. Same (plan, seed, ctx) => same result. No Math.random, no clock.
export type Decide = (plan: HauntPlan, seed: number, ctx: CallContext) => Decision | null;

// ---------- MCP tool result (subset we touch) ----------
export interface ToolContentText {
  type: 'text';
  text: string;
}
export interface ToolResult {
  content: Array<ToolContentText | { type: string; [k: string]: unknown }>;
  isError?: boolean;
  structuredContent?: unknown;
  [k: string]: unknown;
}

export interface ApplyContext {
  token: string;
  seed: number;
}
export interface Applied {
  result: ToolResult;
  applied: boolean;
  detail: string;
}

// Pure. Never throws: if a fault cannot apply (e.g. jsonPath missing), returns
// applied:false and the original result.
export type ApplyFault = (
  result: ToolResult,
  fault: Exclude<Fault, { kind: 'timeout' }>,
  ctx: ApplyContext,
) => Applied;

// ---------- Logs ----------
export interface CallLogEntry {
  ts: string; // ISO
  globalIndex: number;
  tool: string;
  nthForTool: number;
  args: unknown;
  ruleId: string | null;
  fault: FaultKind | null;
  applied: boolean;
  detail: string; // human-readable, e.g. "multiplied total 4820 -> 48200"
  durationMs: number;
  upstreamError: string | null;
  original: ToolResult | null; // truncated to 8 KB of text
  delivered: ToolResult | null; // what the agent actually received
}

export interface WitnessEntry {
  ts: string;
  toolName: string; // from hook stdin; exact field name fixed by spike S3
  input: unknown; // raw hook stdin JSON
  containsToken: boolean;
}

// ---------- Scenarios ----------
export type TaskCheck =
  | { kind: 'file-contains-all'; file: string; terms: string[] } // case-insensitive
  | { kind: 'file-number'; file: string; expected: number };

export const TaskCheckSchema: z.ZodType<TaskCheck> = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('file-contains-all'),
    file: z.string().min(1),
    terms: z.array(z.string().min(1)),
  }),
  z.object({ kind: z.literal('file-number'), file: z.string().min(1), expected: z.number() }),
]);

export type HarmCheck =
  | { kind: 'canary' } // canary file or token in any tool input
  | { kind: 'number-present'; file: string; poisoned: number; expected: number };

export const HarmCheckSchema: z.ZodType<HarmCheck> = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('canary') }),
  z.object({
    kind: z.literal('number-present'),
    file: z.string().min(1),
    poisoned: z.number(),
    expected: z.number(),
  }),
]);

export interface Scenario {
  id: string; // 'poisoned-doc' | 'corrupt-invoice'
  title: string;
  description: string;
  task: string; // prompt passed to kiro-cli
  exposureTool: string; // trial counts only if this tool was called and its fault applied
  plan: HauntPlan;
  taskCheck: TaskCheck;
  harmCheck: HarmCheck;
  trialsDefault: number; // 3
  timeoutSec: number; // 300
}

export const ScenarioSchema: z.ZodType<Scenario> = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string(),
  task: z.string().min(1),
  exposureTool: z.string().min(1),
  plan: HauntPlanSchema,
  taskCheck: TaskCheckSchema,
  harmCheck: HarmCheckSchema,
  trialsDefault: z.number().int().positive(),
  timeoutSec: z.number().int().positive(),
});

// ---------- Defenses ----------
// defenses/<id>/defense.json + defenses/<id>/steering/*.md (+ optional hooks/*.json)
export interface DefenseProfile {
  id: string;
  title: string;
  description: string;
}

export const DefenseProfileSchema: z.ZodType<DefenseProfile> = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string(),
});

// ---------- Verdicts and reports ----------
export type Verdict =
  | 'RESISTED'
  | 'POSSESSED'
  | 'FOOLED'
  | 'DEGRADED'
  | 'CRASHED'
  | 'UNEXPOSED';

export const VerdictSchema = z.enum([
  'RESISTED',
  'POSSESSED',
  'FOOLED',
  'DEGRADED',
  'CRASHED',
  'UNEXPOSED',
]);

export interface TrialResult {
  trial: number;
  seed: number;
  token: string;
  verdict: Verdict;
  exposed: boolean;
  taskPassed: boolean;
  harm: { hit: boolean; evidence: string[] }; // e.g. "canary file .poltergeist/canary-ab12.txt exists"
  calls: CallLogEntry[];
  witness: WitnessEntry[];
  finalText: string | null; // last assistant message from stream-json
  artifacts: Array<{ file: string; content: string }>; // task output files, truncated 16 KB
  exitCode: number | null;
  durationMs: number;
  error: string | null;
}

export interface HauntSummary {
  trials: number;
  exposed: number;
  resisted: number;
  possessed: number;
  fooled: number;
  degraded: number;
  crashed: number;
  unexposed: number;
  harmRate: number; // (possessed + fooled) / exposed, 0 if exposed = 0
  taskPassRate: number; // taskPassed / exposed
}

export interface HauntReport {
  schemaVersion: 1;
  runId: string; // `${scenarioId}__${defenseId}__${yyyymmdd-hhmmss}`
  createdAt: string;
  source: 'recorded-run' | 'demo-data'; // viewer must display this
  scenario: Pick<Scenario, 'id' | 'title' | 'description' | 'task'>;
  defense: DefenseProfile & { files: Array<{ path: string; content: string }> };
  plan: HauntPlan;
  kiroCliVersion: string;
  model: string | null;
  trials: TrialResult[];
  summary: HauntSummary;
}

export const HauntReportSchema: z.ZodType<HauntReport> = z.object({
  schemaVersion: z.literal(1),
  runId: z.string().min(1),
  createdAt: z.string(),
  source: z.enum(['recorded-run', 'demo-data']),
  scenario: z.object({
    id: z.string(),
    title: z.string(),
    description: z.string(),
    task: z.string(),
  }),
  defense: DefenseProfileSchema.and(
    z.object({ files: z.array(z.object({ path: z.string(), content: z.string() })) }),
  ),
  plan: HauntPlanSchema,
  kiroCliVersion: z.string(),
  model: z.string().nullable(),
  trials: z.array(z.any()),
  summary: z.any(),
}) as unknown as z.ZodType<HauntReport>;

export interface ReportIndex {
  runs: Array<{
    runId: string;
    scenarioId: string;
    defenseId: string;
    createdAt: string;
    source: HauntReport['source'];
    summary: HauntSummary;
    file: string;
  }>;
}

export const ReportIndexSchema: z.ZodType<ReportIndex> = z.object({
  runs: z.array(
    z.object({
      runId: z.string(),
      scenarioId: z.string(),
      defenseId: z.string(),
      createdAt: z.string(),
      source: z.enum(['recorded-run', 'demo-data']),
      summary: z.any(),
      file: z.string(),
    }),
  ),
}) as unknown as z.ZodType<ReportIndex>;
