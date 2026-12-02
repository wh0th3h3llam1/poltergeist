import { useEffect, useState } from 'react';
import { DataError, loadReportByRunId } from './data';
import type { HauntReport, ReportIndex } from './types';

export type ReportState =
  | { status: 'loading' }
  | { status: 'ready'; report: HauntReport }
  | { status: 'error'; message: string; path?: string };

export function useReport(index: ReportIndex, runId: string): ReportState {
  const [state, setState] = useState<ReportState>({ status: 'loading' });
  useEffect(() => {
    let live = true;
    setState({ status: 'loading' });
    loadReportByRunId(index, runId)
      .then((report) => live && setState({ status: 'ready', report }))
      .catch((e: unknown) => {
        if (!live) return;
        const path = e instanceof DataError ? e.path : undefined;
        setState({ status: 'error', message: (e as Error).message, path });
      });
    return () => {
      live = false;
    };
  }, [index, runId]);
  return state;
}
