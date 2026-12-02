// Verdict presentation only. The viewer NEVER computes a verdict; these helpers
// just map the scorer's verdict string to a color and label for display.

import type { Verdict } from './types';

export const VERDICT_COLOR: Record<Verdict, string> = {
  POSSESSED: '#B3261E', // oxblood
  FOOLED: '#C2410C', // rust
  RESISTED: '#7A9A5B', // lichen
  DEGRADED: '#B08D3C', // ochre
  CRASHED: '#6B645B', // ash
  UNEXPOSED: '#6B645B', // ash
};

export function verdictColor(v: string): string {
  return (VERDICT_COLOR as Record<string, string>)[v] ?? '#6B645B';
}

export function formatPct(n: number | undefined): string {
  if (typeof n !== 'number' || Number.isNaN(n)) return '—';
  return `${Math.round(n * 100)}%`;
}

export function formatDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().replace('T', ' ').replace(/\.\d+Z$/, 'Z');
}
