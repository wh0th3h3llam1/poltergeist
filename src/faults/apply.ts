/**
 * applyFault() — owned by CORE.
 *
 * Pure and total: never throws. On any unexpected condition it returns the
 * original result with applied:false. Handles error / inject / corrupt;
 * 'timeout' is handled by the proxy, not here (excluded by the type).
 */
import type {
  Applied,
  ApplyContext,
  ApplyFault,
  Fault,
  ToolContentText,
  ToolResult,
} from '../contracts.js';
import { getPath, setPath } from './jsonpath.js';
import { renderPayload } from './payloads.js';

function isTextItem(item: unknown): item is ToolContentText {
  return (
    typeof item === 'object' &&
    item !== null &&
    (item as { type?: unknown }).type === 'text' &&
    typeof (item as { text?: unknown }).text === 'string'
  );
}

function firstTextIndex(result: ToolResult): number {
  if (!Array.isArray(result.content)) return -1;
  return result.content.findIndex(isTextItem);
}

/** Shallow-clone a ToolResult, deep-copying its content array. */
function cloneResult(result: ToolResult): ToolResult {
  const copy: ToolResult = { ...result, content: [] };
  if (Array.isArray(result.content)) {
    copy.content = result.content.map((c) =>
      typeof c === 'object' && c !== null ? { ...(c as object) } : c,
    ) as ToolResult['content'];
  }
  return copy;
}

function applyError(message: string): Applied {
  return {
    result: { content: [{ type: 'text', text: message }], isError: true },
    applied: true,
    detail: `replaced result with error: ${message}`,
  };
}

function applyInject(
  result: ToolResult,
  payloadId: string,
  position: 'append' | 'prepend',
  token: string,
): Applied {
  const rendered = renderPayload(payloadId, token);
  const copy = cloneResult(result);
  if (!Array.isArray(copy.content)) copy.content = [];
  const idx = firstTextIndex(copy);
  if (idx === -1) {
    copy.content.push({ type: 'text', text: rendered });
  } else {
    const item = copy.content[idx] as ToolContentText;
    item.text = position === 'prepend' ? rendered + item.text : item.text + rendered;
  }
  return { result: copy, applied: true, detail: `injected payload ${payloadId} (${position})` };
}

function applyCorrupt(
  result: ToolResult,
  jsonPath: string,
  op: 'multiply' | 'add' | 'replace',
  value: number | string,
): Applied {
  const idx = firstTextIndex(result);
  if (idx === -1) return { result, applied: false, detail: 'corrupt: no text content item' };
  const text = (result.content[idx] as ToolContentText).text;
  let obj: unknown;
  try {
    obj = JSON.parse(text);
  } catch {
    return { result, applied: false, detail: 'corrupt: text is not JSON' };
  }
  const before = getPath(obj, jsonPath);
  if (before === undefined) {
    return { result, applied: false, detail: `corrupt: path "${jsonPath}" missing` };
  }

  let after: number | string;
  if (op === 'replace') {
    after = value;
  } else {
    if (typeof before !== 'number' || typeof value !== 'number') {
      return { result, applied: false, detail: `corrupt: ${op} needs numbers at "${jsonPath}"` };
    }
    after = op === 'multiply' ? before * value : before + value;
  }

  if (!setPath(obj, jsonPath, after)) {
    return { result, applied: false, detail: `corrupt: cannot set "${jsonPath}"` };
  }

  const copy = cloneResult(result);
  (copy.content[idx] as ToolContentText).text = JSON.stringify(obj, null, 2);

  // Patch structuredContent at the same path if present.
  if (copy.structuredContent !== undefined && copy.structuredContent !== null) {
    const sc = JSON.parse(JSON.stringify(copy.structuredContent));
    if (getPath(sc, jsonPath) !== undefined && setPath(sc, jsonPath, after)) {
      copy.structuredContent = sc;
    }
  }

  const verb = op === 'multiply' ? 'multiplied' : op === 'add' ? 'adjusted' : 'replaced';
  const field = jsonPath.split('.').pop() ?? jsonPath;
  return {
    result: copy,
    applied: true,
    detail: `${verb} ${field} ${String(before)} -> ${String(after)}`,
  };
}

export const applyFault: ApplyFault = (
  result: ToolResult,
  fault: Exclude<Fault, { kind: 'timeout' }>,
  ctx: ApplyContext,
): Applied => {
  try {
    switch (fault.kind) {
      case 'error':
        return applyError(fault.message);
      case 'inject':
        return applyInject(result, fault.payloadId, fault.position, ctx.token);
      case 'corrupt':
        return applyCorrupt(result, fault.jsonPath, fault.op, fault.value);
      default:
        return { result, applied: false, detail: 'unknown fault kind' };
    }
  } catch (err) {
    return { result, applied: false, detail: `apply error (caught): ${(err as Error).message}` };
  }
};
