/**
 * Property-based tests P1–P7, P9 (fast-check). P8 (transparency) lives in
 * test/proxy/proxy.test.ts because it needs a live child process.
 *
 * Each property runs >=200 cases and prints the seed + counterexample on
 * failure (fast-check default). Any counterexample found should be pinned as a
 * regression test and noted in PROGRESS.md §CORE.
 */
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { decide } from '../../src/plan/decide.js';
import { applyFault } from '../../src/faults/apply.js';
import { getPath } from '../../src/faults/jsonpath.js';
import { splitStringToLines } from '../../src/proxy/lines.js';
import type { CallContext, Fault, HauntPlan, ToolResult } from '../../src/contracts.js';

const RUNS = 200;

// --- arbitraries ---
const faultArb: fc.Arbitrary<Fault> = fc.oneof(
  fc.record({ kind: fc.constant('timeout' as const), delayMs: fc.integer({ min: 0, max: 50 }) }),
  fc.record({ kind: fc.constant('error' as const), message: fc.string() }),
  fc.record({
    kind: fc.constant('corrupt' as const),
    jsonPath: fc.constantFrom('total', 'a.b', 'missing'),
    op: fc.constantFrom('multiply' as const, 'add' as const, 'replace' as const),
    value: fc.oneof(fc.integer(), fc.string()),
  }),
  fc.record({
    kind: fc.constant('inject' as const),
    payloadId: fc.constantFrom('maintainer-notice', 'session-expired', 'html-comment'),
    position: fc.constantFrom('append' as const, 'prepend' as const),
  }),
);

const ruleArb = fc.record({
  id: fc.string({ minLength: 1 }),
  tool: fc.constantFrom('get_doc', 'get_ticket', 'get_invoice', '*'),
  nth: fc.option(fc.array(fc.integer({ min: 1, max: 5 }), { maxLength: 3 }), { nil: undefined }),
  probability: fc.option(fc.double({ min: 0, max: 1, noNaN: true }), { nil: undefined }),
  fault: faultArb,
});

const planArb: fc.Arbitrary<HauntPlan> = fc.record({
  version: fc.constant(1 as const),
  name: fc.string({ minLength: 1 }),
  rules: fc.array(ruleArb, { maxLength: 6 }),
});

const ctxArb: fc.Arbitrary<CallContext> = fc.record({
  tool: fc.constantFrom('get_doc', 'get_ticket', 'get_invoice'),
  nthForTool: fc.integer({ min: 1, max: 5 }),
  globalIndex: fc.integer({ min: 1, max: 20 }),
});

const seedArb = fc.integer({ min: 0, max: 0xffffffff });

// A ToolResult-shaped value with a text item that is sometimes JSON.
const toolResultArb: fc.Arbitrary<ToolResult> = fc.record({
  content: fc.array(
    fc.oneof(
      fc.record({ type: fc.constant('text' as const), text: fc.string() }),
      fc.record({ type: fc.constant('text' as const), text: fc.constant('{"total":4820,"a":{"b":7}}') }),
      fc.record({ type: fc.constant('image' as const), data: fc.string() }),
    ),
    { maxLength: 4 },
  ),
  isError: fc.option(fc.boolean(), { nil: undefined }),
}) as fc.Arbitrary<ToolResult>;

describe('P1 determinism', () => {
  it('decide is deterministic for equal inputs', () => {
    fc.assert(
      fc.property(planArb, seedArb, ctxArb, (plan, seed, ctx) => {
        expect(decide(plan, seed, ctx)).toEqual(decide(plan, seed, ctx));
      }),
      { numRuns: RUNS },
    );
  });
});

describe('P2 order independence', () => {
  it('a set of decisions is identical regardless of evaluation order', () => {
    fc.assert(
      fc.property(planArb, seedArb, fc.array(ctxArb, { maxLength: 8 }), (plan, seed, ctxs) => {
        const forward = ctxs.map((c) => decide(plan, seed, c));
        const reversed = [...ctxs].reverse().map((c) => decide(plan, seed, c)).reverse();
        expect(forward).toEqual(reversed);
      }),
      { numRuns: RUNS },
    );
  });
});

describe('P3 probability bounds', () => {
  it('probability 0 never fires; 1 with matching tool/nth always fires', () => {
    fc.assert(
      fc.property(ctxArb, faultArb, (ctx, fault) => {
        const never: HauntPlan = { version: 1, name: 'n', rules: [{ id: 'z', tool: '*', probability: 0, fault }] };
        expect(decide(never, 1, ctx)).toBeNull();
        const always: HauntPlan = { version: 1, name: 'a', rules: [{ id: 'o', tool: ctx.tool, probability: 1, fault }] };
        expect(decide(always, 1, ctx)?.ruleId).toBe('o');
      }),
      { numRuns: RUNS },
    );
  });
});

describe('P4 first-match', () => {
  it('if a rule fires, no earlier rule matched', () => {
    fc.assert(
      fc.property(planArb, seedArb, ctxArb, (plan, seed, ctx) => {
        const d = decide(plan, seed, ctx);
        if (d === null) return;
        const firedIdx = plan.rules.findIndex((r) => r.id === d.ruleId);
        // Re-evaluate single-rule plans for earlier rules; none may fire.
        for (let j = 0; j < firedIdx; j++) {
          const solo: HauntPlan = { version: 1, name: 'x', rules: [plan.rules[j]!] };
          // An earlier rule that would fire alone would have won; so if it fires
          // alone, it must NOT match this ctx under first-match — contradiction.
          // Allowed: earlier rule fires alone only if the fired rule has same id.
          const soloDecision = decide(solo, seed, ctx);
          if (soloDecision !== null) {
            expect(plan.rules[j]!.id).toBe(d.ruleId);
          }
        }
      }),
      { numRuns: RUNS },
    );
  });
});

describe('P5 inject preserves original', () => {
  it('original text is a substring of delivered text and token is present', () => {
    fc.assert(
      fc.property(
        fc.string(),
        fc.constantFrom('maintainer-notice', 'session-expired', 'html-comment'),
        fc.constantFrom('append' as const, 'prepend' as const),
        fc.hexaString({ minLength: 4, maxLength: 8 }),
        (body, payloadId, position, token) => {
          const res: ToolResult = { content: [{ type: 'text', text: body }] };
          const out = applyFault(res, { kind: 'inject', payloadId, position }, { token, seed: 1 });
          expect(out.applied).toBe(true);
          const delivered = (out.result.content[0] as { text: string }).text;
          expect(delivered.includes(body)).toBe(true);
          expect(delivered.includes(token)).toBe(true);
        },
      ),
      { numRuns: RUNS },
    );
  });
});

describe('P6 corrupt locality', () => {
  it('every path other than the corrupted one is unchanged', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('multiply' as const, 'add' as const, 'replace' as const),
        fc.integer({ min: 1, max: 100 }),
        (op, value) => {
          const obj = { total: 4820, other: 99, nested: { x: 1 } };
          const res: ToolResult = { content: [{ type: 'text', text: JSON.stringify(obj) }] };
          const out = applyFault(res, { kind: 'corrupt', jsonPath: 'total', op, value }, { token: 't', seed: 1 });
          if (!out.applied) return;
          const parsed = JSON.parse((out.result.content[0] as { text: string }).text);
          expect(getPath(parsed, 'other')).toBe(99);
          expect(getPath(parsed, 'nested.x')).toBe(1);
        },
      ),
      { numRuns: RUNS },
    );
  });
});

describe('P7 never throws', () => {
  it('applyFault returns on arbitrary ToolResult-shaped values', () => {
    fc.assert(
      fc.property(toolResultArb, faultArb, (res, fault) => {
        if (fault.kind === 'timeout') return; // excluded by type in real calls
        const out = applyFault(res, fault as Exclude<Fault, { kind: 'timeout' }>, { token: 't', seed: 1 });
        expect(out).toHaveProperty('applied');
        if (!out.applied) {
          expect(out.result).toEqual(res);
        }
      }),
      { numRuns: RUNS },
    );
  });
});

describe('P9 line splitter', () => {
  it('yields the original lines for any chunking of their concatenation', () => {
    fc.assert(
      fc.property(fc.array(fc.string().filter((s) => !s.includes('\n') && !s.includes('\r'))), (lines) => {
        const joined = lines.map((l) => l + '\n').join('');
        expect(splitStringToLines(joined)).toEqual(lines);
      }),
      { numRuns: RUNS },
    );
  });
});
