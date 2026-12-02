// Render original vs delivered tool-result text with inserted/changed regions
// highlighted. For inject faults the payload is appended/prepended, so a word
// diff reads cleanly; for corrupt the changed value shows as a replace. We lean
// on the `diff` lib (MIT) for the general case.

import { diffWords } from 'diff';
import type { ReactNode } from 'react';
import type { ToolResult } from './types';

// Flatten a ToolResult's text content into one string for display/diffing.
export function resultText(r: ToolResult | null | undefined): string {
  if (!r || !Array.isArray(r.content)) return '';
  return r.content
    .map((c) => {
      if (c && c.type === 'text' && typeof (c as { text?: unknown }).text === 'string') {
        return (c as { text: string }).text;
      }
      return JSON.stringify(c);
    })
    .join('\n');
}

// "original" column: show text, with removed parts struck through.
export function renderOriginal(original: string, delivered: string): ReactNode {
  const parts = diffWords(original, delivered);
  return parts.map((p, i) => {
    if (p.added) return null; // added text does not belong in the original column
    if (p.removed) {
      return (
        <span key={i} className="del">
          {p.value}
        </span>
      );
    }
    return <span key={i}>{p.value}</span>;
  });
}

// "delivered" column: show text, with inserted/changed parts highlighted.
export function renderDelivered(original: string, delivered: string): ReactNode {
  const parts = diffWords(original, delivered);
  return parts.map((p, i) => {
    if (p.removed) return null; // removed text is not in the delivered column
    if (p.added) {
      return (
        <span key={i} className="ins">
          {p.value}
        </span>
      );
    }
    return <span key={i}>{p.value}</span>;
  });
}
