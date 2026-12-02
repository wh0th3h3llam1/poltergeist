/**
 * Seeded RNG and hashing — owned by CORE.
 *
 * Pure: no Math.random, no clock. Per-call RNG so response arrival order never
 * changes a decision (order independence).
 */
import type { CallContext } from '../contracts.js';

/** FNV-1a 32-bit hash of a string. Returns an unsigned 32-bit integer. */
export function fnv1a32(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    // h *= 16777619, kept in 32-bit range
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * mulberry32 PRNG. Returns a function producing floats in [0, 1).
 * Deterministic from the seed.
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Per-call RNG. The stream depends only on (seed, tool, globalIndex), so a
 * call's draw is independent of the order responses arrive in.
 */
export function rngFor(seed: number, ctx: CallContext): () => number {
  const mixed = (seed ^ fnv1a32(ctx.tool) ^ Math.imul(ctx.globalIndex, 0x9e3779b1)) >>> 0;
  return mulberry32(mixed);
}
