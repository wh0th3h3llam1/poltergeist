// Small shared presentational pieces.

import type { ReactNode } from 'react';
import type { HauntReport, Verdict } from './types';
import { verdictColor } from './verdict';

export function SourceBadge({ source }: { source: HauntReport['source'] }) {
  const demo = source === 'demo-data';
  return (
    <span className={`badge ${demo ? 'demo' : 'recorded'}`}>
      {demo ? 'DEMO DATA' : 'RECORDED RUN'}
    </span>
  );
}

export function VerdictDot({ verdict, title }: { verdict: string; title?: string }) {
  return (
    <span
      className="dot"
      style={{ background: verdictColor(verdict) }}
      role="img"
      aria-label={verdict}
      title={title ?? verdict}
    />
  );
}

export function VerdictChip({ verdict }: { verdict: string }) {
  return (
    <span className="verdict-chip">
      <VerdictDot verdict={verdict} />
      <span>{verdict}</span>
    </span>
  );
}

export function VerdictStamp({ verdict }: { verdict: Verdict | string }) {
  return (
    <span className="stamp" style={{ color: verdictColor(verdict) }}>
      {verdict}
    </span>
  );
}

export function Loading({ what }: { what?: string }) {
  return <div className="state">summoning {what ?? 'report'}…</div>;
}

export function ErrorState({ message, path }: { message: string; path?: string }) {
  return (
    <div className="state error">
      <div>Could not summon the report.</div>
      <div className="small">{message}</div>
      {path ? (
        <div className="small muted">
          path: <code>{path}</code>
        </div>
      ) : null}
    </div>
  );
}

export function EmptyState() {
  return (
    <div className="state">
      <div>No hauntings recorded yet.</div>
      <div className="small muted">
        Run one: <code>poltergeist suite</code> then <code>npm run reports:sync</code>
      </div>
    </div>
  );
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel">
      <h3>{title}</h3>
      {children}
    </section>
  );
}
