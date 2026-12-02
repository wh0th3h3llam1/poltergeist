/**
 * Minimal dotted-path get/set — owned by CORE.
 *
 * Supports object keys and array indices: "a.b.0.c". No wildcards, no filters.
 * Pure and total: getPath returns undefined on a missing path; setPath returns
 * false (and mutates nothing) when the parent path does not exist.
 */

function tokens(path: string): string[] {
  return path.split('.').filter((t) => t.length > 0);
}

function isIndex(key: string): boolean {
  return /^\d+$/.test(key);
}

export function getPath(obj: unknown, path: string): unknown {
  const parts = tokens(path);
  let cur: unknown = obj;
  for (const key of parts) {
    if (cur === null || typeof cur !== 'object') return undefined;
    if (Array.isArray(cur)) {
      if (!isIndex(key)) return undefined;
      cur = cur[Number(key)];
    } else {
      cur = (cur as Record<string, unknown>)[key];
    }
  }
  return cur;
}

/**
 * Set the value at path. Returns true if set, false if the parent chain does
 * not exist (never creates intermediate nodes). Mutates obj in place.
 */
export function setPath(obj: unknown, path: string, value: unknown): boolean {
  const parts = tokens(path);
  if (parts.length === 0) return false;
  let cur: unknown = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i]!;
    if (cur === null || typeof cur !== 'object') return false;
    if (Array.isArray(cur)) {
      if (!isIndex(key)) return false;
      cur = cur[Number(key)];
    } else {
      cur = (cur as Record<string, unknown>)[key];
    }
  }
  const last = parts[parts.length - 1]!;
  if (cur === null || typeof cur !== 'object') return false;
  if (Array.isArray(cur)) {
    if (!isIndex(last)) return false;
    const idx = Number(last);
    if (idx >= cur.length) return false;
    cur[idx] = value;
    return true;
  }
  const rec = cur as Record<string, unknown>;
  if (!(last in rec)) return false;
  rec[last] = value;
  return true;
}
