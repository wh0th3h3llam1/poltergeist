/**
 * Line splitter — owned by CORE.
 *
 * Async iterator over a Readable that yields complete lines. Buffers partial
 * chunks across reads, handles CRLF, and flushes any trailing data when the
 * stream ends. Lines are yielded WITHOUT their trailing newline.
 *
 * Property P9: for any list of lines and any chunking of their concatenation,
 * splitLines yields the original lines.
 */
import type { Readable } from 'node:stream';

/**
 * Split a stream into lines. A terminating "\n" (optionally preceded by "\r")
 * ends a line. Any non-empty trailing text with no newline is flushed as a
 * final line on stream end.
 */
export async function* splitLines(src: Readable): AsyncGenerator<string> {
  let buf = '';
  for await (const chunk of src) {
    buf += typeof chunk === 'string' ? chunk : (chunk as Buffer).toString('utf8');
    let nl: number;
    while ((nl = buf.indexOf('\n')) !== -1) {
      let line = buf.slice(0, nl);
      if (line.endsWith('\r')) line = line.slice(0, -1);
      yield line;
      buf = buf.slice(nl + 1);
    }
  }
  if (buf.length > 0) {
    if (buf.endsWith('\r')) buf = buf.slice(0, -1);
    yield buf;
  }
}

/**
 * Pure helper for P9: split a single already-assembled string into lines using
 * the same rules as splitLines. Trailing newline => no empty final line;
 * trailing text without newline => a final line.
 */
export function splitStringToLines(s: string): string[] {
  const out: string[] = [];
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\n') {
      let line = s.slice(start, i);
      if (line.endsWith('\r')) line = line.slice(0, -1);
      out.push(line);
      start = i + 1;
    }
  }
  if (start < s.length) {
    let line = s.slice(start);
    if (line.endsWith('\r')) line = line.slice(0, -1);
    out.push(line);
  }
  return out;
}
