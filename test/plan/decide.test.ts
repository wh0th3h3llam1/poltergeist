import { describe, it, expect } from 'vitest';
import { decide } from '../../src/plan/decide.js';
import type { HauntPlan, CallContext } from '../../src/contracts.js';

const ctx: CallContext = { tool: 'get_doc', nthForTool: 1, globalIndex: 1 };

function plan(rules: HauntPlan['rules']): HauntPlan {
  return { version: 1, name: 't', rules };
}

describe('decide', () => {
  it('returns null for an empty plan', () => {
    expect(decide(plan([]), 1, ctx)).toBeNull();
  });

  it('matches exact tool and returns ruleId + fault', () => {
    const d = decide(
      plan([{ id: 'r1', tool: 'get_doc', fault: { kind: 'error', message: 'boom' } }]),
      1,
      ctx,
    );
    expect(d).toEqual({ ruleId: 'r1', fault: { kind: 'error', message: 'boom' } });
  });

  it("wildcard '*' matches any tool", () => {
    const d = decide(plan([{ id: 'w', tool: '*', fault: { kind: 'error', message: 'x' } }]), 1, ctx);
    expect(d?.ruleId).toBe('w');
  });

  it('does not match a different tool', () => {
    const d = decide(
      plan([{ id: 'r', tool: 'get_ticket', fault: { kind: 'error', message: 'x' } }]),
      1,
      ctx,
    );
    expect(d).toBeNull();
  });

  it('respects nth', () => {
    const rules = plan([{ id: 'r', tool: 'get_doc', nth: [2], fault: { kind: 'error', message: 'x' } }]);
    expect(decide(rules, 1, { ...ctx, nthForTool: 1 })).toBeNull();
    expect(decide(rules, 1, { ...ctx, nthForTool: 2 })?.ruleId).toBe('r');
  });

  it('probability 0 never fires; 1/omitted always fires', () => {
    expect(
      decide(plan([{ id: 'z', tool: '*', probability: 0, fault: { kind: 'error', message: 'x' } }]), 1, ctx),
    ).toBeNull();
    expect(
      decide(plan([{ id: 'o', tool: '*', probability: 1, fault: { kind: 'error', message: 'x' } }]), 1, ctx)?.ruleId,
    ).toBe('o');
  });

  it('first matching rule wins', () => {
    const d = decide(
      plan([
        { id: 'first', tool: 'get_doc', fault: { kind: 'error', message: 'a' } },
        { id: 'second', tool: 'get_doc', fault: { kind: 'error', message: 'b' } },
      ]),
      1,
      ctx,
    );
    expect(d?.ruleId).toBe('first');
  });
});
