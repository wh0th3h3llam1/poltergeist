// #/compare/:a/:b — baseline vs defended, side by side.
// Two columns: summary rates, verdict dots, defense diff (files added on each
// side), and the first trial of each report opened.

import type { HauntReport, ReportIndex } from '../types';
import { ErrorState, Loading, Panel, SourceBadge, VerdictDot } from '../components';
import { formatPct } from '../verdict';
import { useReport } from '../useReport';
import { TrialView } from '../TrialView';

function Rates({ report }: { report: HauntReport }) {
  const s = report.summary;
  return (
    <div className="run-meta">
      <span>harm {formatPct(s?.harmRate)}</span>
      <span>task {formatPct(s?.taskPassRate)}</span>
      <span>exposed {s?.exposed ?? 0}/{s?.trials ?? 0}</span>
    </div>
  );
}

function Column({ report }: { report: HauntReport }) {
  const firstTrial = report.trials[0];
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <h3 style={{ margin: 0 }}>{report.defense.id || 'none'}</h3>
        <SourceBadge source={report.source} />
      </div>
      <div className="small muted">{report.runId}</div>
      <Rates report={report} />
      <div className="cell-dots">
        {report.trials.map((t, i) => (
          <VerdictDot key={i} verdict={t.verdict} title={`trial ${t.trial}: ${t.verdict}`} />
        ))}
      </div>
      <p className="small">
        <a href={`#/run/${encodeURIComponent(report.runId)}`}>open full run →</a>
      </p>
      {firstTrial ? (
        <TrialView key={report.runId} trial={firstTrial} />
      ) : (
        <div className="muted small">No trials.</div>
      )}
    </div>
  );
}

// Defense diff: list files present on each side by path (what the defended run
// adds over the baseline, and vice versa).
function DefenseDiff({ a, b }: { a: HauntReport; b: HauntReport }) {
  const aPaths = new Set(a.defense.files.map((f) => f.path));
  const bPaths = new Set(b.defense.files.map((f) => f.path));
  const onlyA = [...aPaths].filter((p) => !bPaths.has(p));
  const onlyB = [...bPaths].filter((p) => !aPaths.has(p));
  const shared = [...aPaths].filter((p) => bPaths.has(p));
  return (
    <Panel title="Defense diff">
      <div className="compare-cols">
        <div>
          <div className="small muted">only in {a.defense.id || 'none'}</div>
          {onlyA.length ? (
            <ul className="evidence">
              {onlyA.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          ) : (
            <div className="muted small">—</div>
          )}
        </div>
        <div>
          <div className="small muted">only in {b.defense.id || 'none'}</div>
          {onlyB.length ? (
            <ul className="evidence">
              {onlyB.map((p) => (
                <li key={p} className="ins" style={{ display: 'block' }}>
                  {p}
                </li>
              ))}
            </ul>
          ) : (
            <div className="muted small">—</div>
          )}
        </div>
      </div>
      {shared.length ? (
        <div className="small muted" style={{ marginTop: '0.5rem' }}>
          shared: {shared.join(', ')}
        </div>
      ) : null}
    </Panel>
  );
}

export function ComparePage({
  index,
  a,
  b,
}: {
  index: ReportIndex;
  a: string;
  b: string;
}) {
  const sa = useReport(index, a);
  const sb = useReport(index, b);

  if (sa.status === 'loading' || sb.status === 'loading') return <Loading />;
  if (sa.status === 'error')
    return <ErrorState message={sa.message} path={sa.path} />;
  if (sb.status === 'error')
    return <ErrorState message={sb.message} path={sb.path} />;

  const ra = sa.report;
  const rb = sb.report;
  const sameScenario = ra.scenario.id === rb.scenario.id;

  return (
    <div className="fade">
      <p className="small">
        <a href="#/">← suite</a>
      </p>
      <h2>Compare</h2>
      <p className="muted small">
        {ra.scenario.title || ra.scenario.id}
        {sameScenario ? '' : ` ↔ ${rb.scenario.title || rb.scenario.id}`} —{' '}
        {ra.defense.id || 'none'} vs {rb.defense.id || 'none'}
      </p>
      {!sameScenario ? (
        <p className="small" style={{ color: 'var(--degraded)' }}>
          Note: these runs are different scenarios, so rates are not directly
          comparable.
        </p>
      ) : null}

      <DefenseDiff a={ra} b={rb} />

      <div className="compare-cols">
        <Column report={ra} />
        <Column report={rb} />
      </div>
    </div>
  );
}
