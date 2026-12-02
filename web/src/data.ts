// Data layer: fetch the report index and individual run files.
//
// Shape validation is deliberately TOLERANT: unknown fields are ignored and we
// only assert the handful of fields the viewer reads. The viewer never computes
// verdicts; it trusts the scorer's values in the report.

import type { HauntReport, ReportIndex, ReportIndexEntry } from './types';

// Vite serves web/public at the app base, so './reports/...' resolves under the
// Pages subpath too (base: './').
const REPORTS_BASE = 'reports';

export class DataError extends Error {
  constructor(
    message: string,
    readonly path: string,
  ) {
    super(message);
    this.name = 'DataError';
  }
}

async function fetchJson(path: string): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(path, { cache: 'no-cache' });
  } catch (e) {
    throw new DataError(`Network error: ${(e as Error).message}`, path);
  }
  if (!res.ok) {
    throw new DataError(`HTTP ${res.status} ${res.statusText}`, path);
  }
  try {
    return await res.json();
  } catch (e) {
    throw new DataError(`Invalid JSON: ${(e as Error).message}`, path);
  }
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

// Tolerant index parse: keep only entries that carry the fields the matrix and
// run list need. Unknown fields pass through untouched.
export function parseIndex(raw: unknown): ReportIndex {
  if (!isObject(raw) || !Array.isArray(raw.runs)) {
    throw new DataError('Index is not { runs: [...] }', `${REPORTS_BASE}/index.json`);
  }
  const runs: ReportIndexEntry[] = [];
  for (const r of raw.runs) {
    if (!isObject(r)) continue;
    if (typeof r.runId !== 'string' || typeof r.file !== 'string') continue;
    runs.push({
      runId: r.runId,
      scenarioId: typeof r.scenarioId === 'string' ? r.scenarioId : '',
      defenseId: typeof r.defenseId === 'string' ? r.defenseId : '',
      createdAt: typeof r.createdAt === 'string' ? r.createdAt : '',
      source: r.source === 'recorded-run' ? 'recorded-run' : 'demo-data',
      summary: (isObject(r.summary) ? r.summary : {}) as unknown as ReportIndexEntry['summary'],
      file: r.file,
    });
  }
  return { runs };
}

// Tolerant report parse: assert the top-level shape, default the arrays, and let
// unknown fields ride along. Returns the value typed as HauntReport.
export function parseReport(raw: unknown, path: string): HauntReport {
  if (!isObject(raw)) {
    throw new DataError('Report is not an object', path);
  }
  if (!isObject(raw.scenario) || !isObject(raw.summary)) {
    throw new DataError('Report missing scenario or summary', path);
  }
  const rep = raw as unknown as HauntReport;
  // Guarantee the arrays the UI maps over exist.
  if (!Array.isArray(rep.trials)) rep.trials = [];
  if (!rep.defense) {
    rep.defense = { id: '', title: '', description: '', files: [] };
  } else if (!Array.isArray(rep.defense.files)) {
    rep.defense.files = [];
  }
  return rep;
}

export async function loadIndex(): Promise<ReportIndex> {
  const raw = await fetchJson(`${REPORTS_BASE}/index.json`);
  return parseIndex(raw);
}

export async function loadReport(entry: ReportIndexEntry): Promise<HauntReport> {
  const path = `${REPORTS_BASE}/${entry.file}`;
  const raw = await fetchJson(path);
  return parseReport(raw, path);
}

export async function loadReportByRunId(
  index: ReportIndex,
  runId: string,
): Promise<HauntReport> {
  const entry = index.runs.find((r) => r.runId === runId);
  if (!entry) {
    throw new DataError(`No run with id "${runId}" in index`, `${REPORTS_BASE}/index.json`);
  }
  return loadReport(entry);
}
