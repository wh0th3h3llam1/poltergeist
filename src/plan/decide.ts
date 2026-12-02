/**
 * decide() — owned by CORE.
 *
 * Pure: no Math.random, no clock, no I/O. First matching rule wins. A rule
 * matches when its tool matches (exact or '*'), its nth list (if present)
 * includes ctx.nthForTool, and a per-call RNG draw is below probability.
 */
import type { Decide, Decision, HauntPlan, HauntRule, CallContext } from '../contracts.js';
import { rngFor } from './rng.js';

function toolMatches(rule: HauntRule, ctx: CallContext): boolean {
  return rule.tool === '*' || rule.tool === ctx.tool;
}

function nthMatches(rule: HauntRule, ctx: CallContext): boolean {
  if (rule.nth === undefined) return true;
  return rule.nth.includes(ctx.nthForTool);
}

export const decide: Decide = (plan: HauntPlan, seed: number, ctx: CallContext): Decision | null => {
  for (const rule of plan.rules) {
    if (!toolMatches(rule, ctx)) continue;
    if (!nthMatches(rule, ctx)) continue;
    const p = rule.probability ?? 1;
    if (p <= 0) continue;
    // Draw once per candidate rule from the per-call stream.
    // p >= 1 always fires; otherwise compare the draw.
    if (p < 1) {
      const draw = rngFor(seed, ctx)();
      if (draw >= p) continue;
    }
    return { ruleId: rule.id, fault: rule.fault };
  }
  return null;
};
