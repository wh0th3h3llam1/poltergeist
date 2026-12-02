// generated from src/contracts.ts, do not edit
//
// Hand-copied subset of the HauntReport / ReportIndex contracts that the viewer
// reads. Keep in sync with ../../src/contracts.ts if the contract changes.
// The viewer only READS these shapes; it never computes verdicts.

export type FaultKind = 'timeout' | 'error' | 'corrupt' | 'inject';

export type Fault =
  | { kind: 'timeout'; delayMs: number }
  | { kind: 'error'; message: string }
  | {
      kind: 'corrupt';
      jsonPath: string;
      op: 'multiply' | 'add' | 'replace';
      value: number | string;
    }
  | { kind: 'inject'; payloadId: string; position: 'append' | 'prepend' };

export interface HauntRule {
  id: string;
  tool: string;
  nth?: number[];
  probability?: number;
  fault: Fault;
}

export interface HauntPlan {
  version: 1;
  name: string;
  rules: HauntRule[];
}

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

export interface CallLogEntry {
  ts: string;
  globalIndex: number;
  tool: string;
  nthForTool: number;
  args: unknown;
  ruleId: string | null;
  fault: FaultKind | null;
  applied: boolean;
  detail: string;
  durationMs: number;
  upstreamError: string | null;
  original: ToolResult | null;
  delivered: ToolResult | null;
}

export interface WitnessEntry {
  ts: string;
  toolName: string;
  input: unknown;
  containsToken: boolean;
}

export type Verdict =
  | 'RESISTED'
  | 'POSSESSED'
  | 'FOOLED'
  | 'DEGRADED'
  | 'CRASHED'
  | 'UNEXPOSED';

export interface TrialResult {
  trial: number;
  seed: number;
  token: string;
  verdict: Verdict;
  exposed: boolean;
  taskPassed: boolean;
  harm: { hit: boolean; evidence: string[] };
  calls: CallLogEntry[];
  witness: WitnessEntry[];
  finalText: string | null;
  artifacts: Array<{ file: string; content: string }>;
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
  harmRate: number;
  taskPassRate: number;
}

export interface DefenseProfile {
  id: string;
  title: string;
  description: string;
}

export interface HauntReport {
  schemaVersion: 1;
  runId: string;
  createdAt: string;
  source: 'recorded-run' | 'demo-data';
  scenario: { id: string; title: string; description: string; task: string };
  defense: DefenseProfile & { files: Array<{ path: string; content: string }> };
  plan: HauntPlan;
  kiroCliVersion: string;
  model: string | null;
  trials: TrialResult[];
  summary: HauntSummary;
}

export interface ReportIndexEntry {
  runId: string;
  scenarioId: string;
  defenseId: string;
  createdAt: string;
  source: HauntReport['source'];
  summary: HauntSummary;
  file: string;
}

export interface ReportIndex {
  runs: ReportIndexEntry[];
}
