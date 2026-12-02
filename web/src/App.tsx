import { useEffect, useState } from 'react';
import { DataError, loadIndex } from './data';
import type { ReportIndex } from './types';
import { useRoute } from './router';
import { ErrorState, Loading } from './components';
import { HomePage } from './pages/Home';
import { RunPage } from './pages/Run';
import { ComparePage } from './pages/Compare';

type IndexState =
  | { status: 'loading' }
  | { status: 'ready'; index: ReportIndex }
  | { status: 'error'; message: string; path?: string };

export function App() {
  const route = useRoute();
  const [idx, setIdx] = useState<IndexState>({ status: 'loading' });

  useEffect(() => {
    let live = true;
    loadIndex()
      .then((index) => live && setIdx({ status: 'ready', index }))
      .catch((e: unknown) => {
        if (!live) return;
        const path = e instanceof DataError ? e.path : undefined;
        setIdx({ status: 'error', message: (e as Error).message, path });
      });
    return () => {
      live = false;
    };
  }, []);

  return (
    <div className="app">
      <header className="topbar">
        <h1>Poltergeist</h1>
        <span className="tag">haunt report viewer · case file</span>
        <nav>
          <a href="#/">suite</a>
        </nav>
      </header>

      {idx.status === 'loading' ? <Loading what="index" /> : null}
      {idx.status === 'error' ? (
        <ErrorState message={idx.message} path={idx.path} />
      ) : null}

      {idx.status === 'ready' ? (
        route.name === 'home' ? (
          <HomePage index={idx.index} />
        ) : route.name === 'run' ? (
          <RunPage index={idx.index} runId={route.runId} />
        ) : route.name === 'compare' ? (
          <ComparePage index={idx.index} a={route.a} b={route.b} />
        ) : (
          <div className="state">
            Unknown route: <code>{route.hash}</code>. <a href="#/">Back to the suite</a>.
          </div>
        )
      ) : null}
    </div>
  );
}
