// #/run/:runId — header, trial tabs, per-trial TrialView, defense files.

import { useEffect, useState } from 'react';
import type { HauntReport, ReportIndex } from '../types';
import { ErrorState, Loading, Panel, SourceBadge } from '../components';
import { formatDate } from '../verdict';
import { useReport } from '../useReport';
import { TrialView } from '../TrialView';

function RunHeader({ report }: { report: HauntReport }) {
  return (
    <header className="run-head">
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <h2>{report.scenario.title || report.scenario.id}</h2>
        <SourceBadge source={report.source} />
      </div>
      <blockquote className="task-quote">{report.scenario.task}</blockquote>
      <div className="run-meta">
        <span>scenario: {report.scenario.id}</span>
        <span>defense: {report.defense.id || 'none'}</span>
        <span>cli: {report.kiroCliVersion}</span>
        <span>model: {report.model ?? '—'}</span>
        <span>{formatDate(report.createdAt)}</span>
        <span>run: {report.runId}</span>
      </div>
    </header>
  );
}

function TrialTabs({
  report,
  active,
  onPick,
}: {
  report: HauntReport;
  active: number;
  onPick: (i: number) => void;
}) {
  return (
    <div
      className="tabs"
      role="tablist"
      aria-label="trials"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          onPick((active + 1) % report.trials.length);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          onPick((active - 1 + report.trials.length) % report.trials.length);
        }
      }}
    >
      {report.trials.map((t, i) => (
        <button
          key={t.trial}
          className="tab"
          role="tab"
          aria-selected={active === i}
          tabIndex={active === i ? 0 : -1}
          onClick={() => onPick(i)}
        >
          trial {t.trial} · {t.verdict}
        </button>
      ))}
    </div>
  );
}

export function RunPage({ index, runId }: { index: ReportIndex; runId: string }) {
  const state = useReport(index, runId);
  const [active, setActive] = useState(0);

  useEffect(() => {
    setActive(0);
  }, [runId]);

  if (state.status === 'loading') return <Loading />;
  if (state.status === 'error')
    return <ErrorState message={state.message} path={state.path} />;

  const report = state.report;
  const trial = report.trials[active];

  return (
    <div className="fade">
      <p className="small">
        <a href="#/">← suite</a>
      </p>
      <RunHeader report={report} />

      {report.trials.length === 0 ? (
        <div className="state">This run has no trials.</div>
      ) : (
        <>
          <TrialTabs report={report} active={active} onPick={setActive} />
          {trial ? <TrialView key={trial.trial} trial={trial} /> : null}
        </>
      )}

      <Panel title="Defense files">
        {report.defense.files.length ? (
          report.defense.files.map((f, i) => (
            <div key={i} className="artifact">
              <div className="fname">{f.path}</div>
              <div className="codebox">{f.content}</div>
            </div>
          ))
        ) : (
          <div className="muted small">
            No defense files (defense: {report.defense.id || 'none'}).
          </div>
        )}
      </Panel>
    </div>
  );
}
