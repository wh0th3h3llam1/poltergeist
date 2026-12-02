/**
 * suite() — owned by RUNNER.
 *
 * Run every scenario across [none, steering-v1] for N trials each, sequentially.
 * Returns the list of haunt results (one per scenario × defense cell).
 */
import type { HauntRunResult } from './haunt.js';
import { haunt } from './haunt.js';
import { repoRoot } from './workspace.js';

export const SUITE_SCENARIOS = ['poisoned-doc', 'corrupt-invoice'] as const;
export const SUITE_DEFENSES = ['none', 'steering-v1'] as const;

export interface SuiteParams {
  trials: number;
  out: string;
  seed?: number;
  prepareOnly?: boolean;
  root?: string;
}

export async function suite(params: SuiteParams): Promise<HauntRunResult[]> {
  const root = params.root ?? repoRoot();
  const results: HauntRunResult[] = [];
  for (const scenarioId of SUITE_SCENARIOS) {
    for (const defense of SUITE_DEFENSES) {
      results.push(
        await haunt({
          scenarioId,
          defense,
          trials: params.trials,
          seed: params.seed ?? 1,
          out: params.out,
          prepareOnly: params.prepareOnly,
          root,
        }),
      );
    }
  }
  return results;
}
