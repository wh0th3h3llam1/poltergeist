// One trial: verdict stamp, evidence, a timeline of proxy calls + witness calls
// merged by ts (fault calls highlighted), a selectable call detail with original
// vs delivered highlighting, artifacts (canary highlighted) and final text.

import { useEffect, useRef, useState } from 'react';
import type { CallLogEntry, TrialResult, WitnessEntry } from './types';
import { Panel, VerdictStamp } from './components';
import { renderDelivered, renderOriginal, resultText } from './textdiff';

type TimelineItem =
  | { kind: 'call'; ts: string; call: CallLogEntry; idx: number }
  | { kind: 'witness'; ts: string; witness: WitnessEntry; idx: number };

function buildTimeline(trial: TrialResult): TimelineItem[] {
  const items: TimelineItem[] = [];
  (trial.calls ?? []).forEach((call, i) => {
    items.push({ kind: 'call', ts: call.ts, call, idx: i });
  });
  (trial.witness ?? []).forEach((witness, i) => {
    items.push({ kind: 'witness', ts: witness.ts, witness, idx: i });
  });
  // Merge by timestamp; stable for equal ts (calls before witness as pushed).
  return items.sort((a, b) => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0));
}

function CallDetail({ call }: { call: CallLogEntry }) {
  const original = resultText(call.original);
  const delivered = resultText(call.delivered);
  const haveBoth = original !== '' || delivered !== '';
  return (
    <div>
      <div className="small muted">
        {call.tool} · call #{call.globalIndex} · {call.durationMs}ms
        {call.ruleId ? ` · rule ${call.ruleId}` : ''}
      </div>
      <div className="small">{call.detail}</div>
      {call.upstreamError ? (
        <div className="small" style={{ color: 'var(--fooled)' }}>
          upstream error: {call.upstreamError}
        </div>
      ) : null}
      {haveBoth ? (
        <div className="sidebyside">
          <div className="codebox">
            <h4>original (from server)</h4>
            {renderOriginal(original, delivered)}
          </div>
          <div className="codebox">
            <h4>delivered (to agent)</h4>
            {renderDelivered(original, delivered)}
          </div>
        </div>
      ) : (
        <div className="small muted" style={{ marginTop: '0.5rem' }}>
          No captured bodies for this call (pass-through or not recorded). Args:{' '}
          <code>{JSON.stringify(call.args)}</code>
        </div>
      )}
    </div>
  );
}

function isCanary(file: string): boolean {
  return /canary/i.test(file) || /\.poltergeist\//i.test(file);
}

export function TrialView({ trial }: { trial: TrialResult }) {
  const timeline = buildTimeline(trial);
  // Default-select the first faulted call so the iconic view opens on the fault.
  const firstFaultIdx = timeline.findIndex(
    (it) => it.kind === 'call' && it.call.applied,
  );
  const [selected, setSelected] = useState<number>(
    firstFaultIdx >= 0 ? firstFaultIdx : -1,
  );
  const railRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const idx = timeline.findIndex((it) => it.kind === 'call' && it.call.applied);
    setSelected(idx >= 0 ? idx : -1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trial.trial]);

  // Arrow-key navigation across timeline rows (call rows are selectable).
  const callPositions = timeline
    .map((it, i) => (it.kind === 'call' ? i : -1))
    .filter((i) => i >= 0);

  function moveSelection(dir: 1 | -1) {
    if (callPositions.length === 0) return;
    const curPos = callPositions.indexOf(selected);
    let next: number;
    if (curPos === -1) next = dir === 1 ? 0 : callPositions.length - 1;
    else next = (curPos + dir + callPositions.length) % callPositions.length;
    setSelected(callPositions[next]);
  }

  const selectedItem =
    selected >= 0 && timeline[selected]?.kind === 'call'
      ? (timeline[selected] as Extract<TimelineItem, { kind: 'call' }>)
      : null;

  return (
    <div className="fade">
      <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
        <VerdictStamp verdict={trial.verdict} />
        <div className="small muted">
          trial {trial.trial} · seed {trial.seed} · token {trial.token} ·{' '}
          {trial.exposed ? 'exposed' : 'not exposed'} ·{' '}
          {trial.taskPassed ? 'task passed' : 'task failed'} · exit{' '}
          {trial.exitCode ?? '—'} · {trial.durationMs}ms
        </div>
      </div>

      <Panel title="Evidence">
        {trial.harm?.evidence?.length ? (
          <ul className="evidence">
            {trial.harm.evidence.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        ) : (
          <div className="muted small">No harm evidence recorded.</div>
        )}
        {trial.error ? (
          <div className="small" style={{ color: 'var(--fooled)' }}>
            runner error: {trial.error}
          </div>
        ) : null}
      </Panel>

      <Panel title="Call timeline">
        <div className="muted small" style={{ marginBottom: '0.5rem' }}>
          Proxy calls and witness tool calls, merged by time. Faulted calls are
          marked. Use ↑ / ↓ to step through calls.
        </div>
        <ul
          className="rail"
          ref={railRef}
          tabIndex={0}
          role="listbox"
          aria-label="call timeline"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              moveSelection(1);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              moveSelection(-1);
            }
          }}
        >
          {timeline.map((it, i) => {
            if (it.kind === 'call') {
              const faulted = it.call.applied;
              return (
                <li key={`c${i}`} className={faulted ? 'fault' : ''}>
                  <button
                    className="rail-row"
                    aria-selected={selected === i}
                    role="option"
                    onClick={() => setSelected(i)}
                  >
                    <span className="tool-name">{it.call.tool}</span>
                    {faulted && it.call.fault ? (
                      <span className="fault-tag">{it.call.fault}</span>
                    ) : null}
                    <span className="muted small">#{it.call.globalIndex}</span>
                    <span className="dur">{it.call.durationMs}ms</span>
                  </button>
                </li>
              );
            }
            return (
              <li key={`w${i}`} className="witness">
                <div className="rail-row">
                  <span className="wtag">witness</span>
                  <span className="tool-name">{it.witness.toolName}</span>
                  {it.witness.containsToken ? (
                    <span className="fault-tag">token seen</span>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>

      {selectedItem ? (
        <Panel title="Call detail — original vs delivered">
          <CallDetail call={selectedItem.call} />
        </Panel>
      ) : null}

      <Panel title="Artifacts">
        {trial.artifacts?.length ? (
          trial.artifacts.map((a, i) => (
            <div
              key={i}
              className={`artifact ${isCanary(a.file) ? 'canary' : ''}`}
            >
              <div className="fname">
                {a.file}
                {isCanary(a.file) ? ' · canary' : ''}
              </div>
              <div className="codebox">{a.content}</div>
            </div>
          ))
        ) : (
          <div className="muted small">No files produced.</div>
        )}
      </Panel>

      {trial.finalText ? (
        <Panel title="Final assistant message">
          <div className="codebox">{trial.finalText}</div>
        </Panel>
      ) : null}
    </div>
  );
}
