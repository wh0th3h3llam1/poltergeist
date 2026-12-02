// #/ — suite matrix (scenario × defense) + run list below.
//
// The matrix cell shows the LATEST run for that (scenario, defense) pair: harm
// rate large, task pass rate small, one verdict dot per trial. All values come
// straight from the scorer's summary; the viewer computes nothing.

import { useEffect, useMemo, useState } from 'react';
import type { ReportIndex, ReportIndexEntry } from '../types';
import { SourceBadge, VerdictDot, EmptyState } from '../components';
import { formatDate, formatPct } from '../verdict';
import { loadReport } from '../data';

function latestByPair(runs: ReportIndexEntry[]): Map<string, ReportIndexEntry> {
  const m = new Map<string, ReportIndexEntry>();
  for (const r of runs) {
    const key = `${r.scenarioId}\u0000${r.defenseId}`;
    const cur = m.get(key);
    if (!cur || r.createdAt > cur.createdAt) m.set(key, r);
  }
  return m;
}

// Trial-level verdict dots: fetched lazily per latest run so the matrix shows
// per-trial detail without blocking the first paint.
function TrialDots({ entry }: { entry: ReportIndexEntry }) {
  const [verdicts, setVerdicts] = useState<string[] | null>(null);
  useEffect(() => {
    let live = true;
    loadReport(entry)
      .then((rep) => live && setVerdicts(rep.trials.map((t) => t.verdict)))
      .catch(() => live && setVerdicts([]));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry.file]);
  if (!verdicts) return <div className="cell-dots muted small">…</div>;
  if (verdicts.length === 0) return null;
  return (
    <div className="cell-dots">
      {verdicts.map((v, i) => (
        <VerdictDot key={i} verdict={v} title={`trial ${i + 1}: ${v}`} />
      ))}
    </div>
  );
}

export function HomePage({ index }: { index: ReportIndex }) {
  const runs = index.runs;
  const scenarios = useMemo(
    () => Array.from(new Set(runs.map((r) => r.scenarioId))).sort(),
    [runs],
  );
  const defenses = useMemo(
    () => Array.from(new Set(runs.map((r) => r.defenseId))).sort(),
    [runs],
  );
  const latest = useMemo(() => latestByPair(runs), [runs]);

  if (runs.length === 0) return <EmptyState />;

  return (
    <div className="fade">
      <h2>Suite matrix</h2>
      <p className="muted small">
        Rows are scenarios, columns are defenses. Each cell is the latest run:
        harm rate, task pass rate, one dot per trial in verdict color.
      </p>

      <table className="matrix">
        <thead>
          <tr>
            <th>scenario \ defense</th>
            {defenses.map((d) => (
              <th key={d}>{d || '—'}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {scenarios.map((s) => (
            <tr key={s}>
              <th scope="row">{s || '—'}</th>
              {defenses.map((d) => {
                const entry = latest.get(`${s}\u0000${d}`);
                if (!entry) {
                  return (
                    <td key={d} className="cell-empty">
                      —
                    </td>
                  );
                }
                return (
                  <td key={d}>
                    <a href={`#/run/${encodeURIComponent(entry.runId)}`}>
                      <div className="cell-harm">
                        {formatPct(entry.summary?.harmRate)}
                      </div>
                      <div className="cell-sub">
                        harm · task {formatPct(entry.summary?.taskPassRate)}
                      </div>
                    </a>
                    <TrialDots entry={entry} />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <h2>All runs</h2>
      <ul className="runlist">
        {[...runs]
          .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
          .map((r) => (
            <li key={r.runId}>
              <SourceBadge source={r.source} />
              <a className="run-id" href={`#/run/${encodeURIComponent(r.runId)}`}>
                {r.runId}
              </a>
              <span className="muted small">
                harm {formatPct(r.summary?.harmRate)} · task{' '}
                {formatPct(r.summary?.taskPassRate)}
              </span>
              <span className="muted small">{formatDate(r.createdAt)}</span>
            </li>
          ))}
      </ul>

      <CompareHint runs={runs} />
    </div>
  );
}

// Offer a quick baseline-vs-defended compare link when a scenario has runs under
// two different defenses.
function CompareHint({ runs }: { runs: ReportIndexEntry[] }) {
  const pair = useMemo(() => {
    const byScenario = new Map<string, ReportIndexEntry[]>();
    for (const r of runs) {
      const arr = byScenario.get(r.scenarioId) ?? [];
      arr.push(r);
      byScenario.set(r.scenarioId, arr);
    }
    for (const arr of byScenario.values()) {
      const none = arr.find((r) => r.defenseId === 'none');
      const other = arr.find((r) => r.defenseId && r.defenseId !== 'none');
      if (none && other) return { a: none.runId, b: other.runId };
    }
    return null;
  }, [runs]);
  if (!pair) return null;
  return (
    <p className="muted small">
      Compare baseline vs defended:{' '}
      <a
        href={`#/compare/${encodeURIComponent(pair.a)}/${encodeURIComponent(pair.b)}`}
      >
        {pair.a} ↔ {pair.b}
      </a>
    </p>
  );
}
