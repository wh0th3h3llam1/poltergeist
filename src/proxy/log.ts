/**
 * CallLogEntry writer — owned by CORE.
 *
 * Appends one JSON line per tracked call to the log path. Truncates original /
 * delivered result text to 8 KB each. Append-only; fsync not required.
 */
import { appendFileSync } from 'node:fs';
import type { CallLogEntry, ToolResult } from '../contracts.js';

const MAX_TEXT = 8 * 1024;

function truncateResult(result: ToolResult | null): ToolResult | null {
  if (result === null) return null;
  if (!Array.isArray(result.content)) return result;
  const content = result.content.map((item) => {
    if (
      typeof item === 'object' &&
      item !== null &&
      (item as { type?: unknown }).type === 'text' &&
      typeof (item as { text?: unknown }).text === 'string'
    ) {
      const text = (item as { text: string }).text;
      if (text.length > MAX_TEXT) {
        return { ...item, text: text.slice(0, MAX_TEXT) + '…[truncated]' };
      }
    }
    return item;
  }) as ToolResult['content'];
  return { ...result, content };
}

export class CallLog {
  constructor(private readonly path: string) {}

  append(entry: CallLogEntry): void {
    const safe: CallLogEntry = {
      ...entry,
      original: truncateResult(entry.original),
      delivered: truncateResult(entry.delivered),
    };
    try {
      appendFileSync(this.path, JSON.stringify(safe) + '\n', 'utf8');
    } catch (err) {
      process.stderr.write(`poltergeist: call log write failed: ${(err as Error).message}\n`);
    }
  }
}
