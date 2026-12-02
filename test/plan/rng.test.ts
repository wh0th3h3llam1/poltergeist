import { describe, it, expect } from 'vitest';
import { fnv1a32, mulberry32, rngFor } from '../../src/plan/rng.js';
import type { CallContext } from '../../src/contracts.js';

describe('rng', () => {
  it('fnv1a32 is deterministic and unsigned', () => {
    const a = fnv1a32('get_doc');
    const b = fnv1a32('get_doc');
    expect(a).toBe(b);
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThanOrEqual(0xffffffff);
    expect(fnv1a32('get_doc')).not.toBe(fnv1a32('get_ticket'));
  });

  it('mulberry32 produces a repeatable stream in [0,1)', () => {
    const r1 = mulberry32(42);
    const r2 = mulberry32(42);
    for (let i = 0; i < 100; i++) {
      const v = r1();
      expect(v).toBe(r2());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('rngFor depends on seed, tool and globalIndex', () => {
    const ctx: CallContext = { tool: 'get_doc', nthForTool: 1, globalIndex: 2 };
    const a = rngFor(1, ctx)();
    const b = rngFor(1, ctx)();
    expect(a).toBe(b);
    const other: CallContext = { tool: 'get_doc', nthForTool: 1, globalIndex: 3 };
    expect(rngFor(1, other)()).not.toBe(a);
  });
});
