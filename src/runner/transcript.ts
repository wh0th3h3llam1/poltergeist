/**
 * Transcript parser — owned by RUNNER.
 *
 * Reads a `--output-format stream-json` transcript (one JSON event per line)
 * and extracts the final assistant text. The exact event schema is fixed by
 * spike S4; until then this tolerates several common shapes and ignores any
 * unknown event type without throwing.
 *
 * Strategy: walk every line, pull assistant text out of each event we
 * recognize, and keep the last non-empty assistant text seen. Unknown or
 * unparseable lines are skipped.
 */

/** Extract assistant text from one parsed stream-json event, or null. */
export function assistantTextOf(event: unknown): string | null {
  if (typeof event !== 'object' || event === null) return null;
  const e = event as Record<string, unknown>;

  // Shape A: { type: 'assistant', message: { content: [{ type:'text', text }] } }
  // Shape B: { type: 'result', result: '<final text>' } (Claude Code style)
  // Shape C: { role: 'assistant', content: '...' | [...] }
  // Shape D: { type: 'text', text: '...' }

  if (e.type === 'result' && typeof e.result === 'string') {
    return e.result;
  }

  const message = (e.message ?? e) as Record<string, unknown>;
  const role = e.role ?? message.role;
  const isAssistant = e.type === 'assistant' || role === 'assistant';

  // Direct text events.
  if (e.type === 'text' && typeof e.text === 'string') {
    return e.text;
  }

  const content = message.content ?? e.content;
  if (typeof content === 'string') {
    return isAssistant || e.type === undefined ? content : null;
  }
  if (Array.isArray(content)) {
    const parts: string[] = [];
    for (const item of content) {
      if (typeof item === 'string') parts.push(item);
      else if (
        typeof item === 'object' &&
        item !== null &&
        (item as Record<string, unknown>).type === 'text' &&
        typeof (item as Record<string, unknown>).text === 'string'
      ) {
        parts.push((item as Record<string, unknown>).text as string);
      }
    }
    const joined = parts.join('').trim();
    if (joined.length > 0 && (isAssistant || e.type === 'assistant')) return joined;
    if (joined.length > 0 && e.type === undefined) return joined;
  }

  return null;
}

/** Parse the whole transcript text; return the last non-empty assistant text. */
export function parseFinalText(transcript: string): string | null {
  let last: string | null = null;
  for (const line of transcript.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let event: unknown;
    try {
      event = JSON.parse(trimmed);
    } catch {
      continue; // tolerate non-JSON lines
    }
    const text = assistantTextOf(event);
    if (text !== null && text.trim().length > 0) last = text;
  }
  return last;
}
