/**
 * Runner module — owned by RUNNER.
 * Trial workspace, kiro-cli invocation, suite. See §Trial workspace contract.
 *
 * cli.ts (LEAD) imports runHaunt / runSuite from here; they delegate to the
 * real haunt() / suite() implementations. When no usable headless kiro-cli is
 * on this host, haunt() falls back to prepare-only automatically (writes the
 * trial dirs and prints the task), per §Fallback F2 — no CLI flag is needed.
 */
import { haunt } from './haunt.js';
import { suite } from './suite.js';

export interface HauntOptions {
  scenarioId: string;
  defense: string;
  trials: number;
  seed: number;
  out: string;
}

export interface SuiteOptions {
  trials: number;
  out: string;
}

export async function runHaunt(opts: HauntOptions): Promise<number> {
  try {
    const result = await haunt(opts);
    if (result.report) {
      process.stdout.write(
        `haunt ${result.report.runId}: ${JSON.stringify(result.report.summary)}\n` +
          `report: ${result.reportFile}\n`,
      );
    } else {
      process.stdout.write(
        `haunt prepared ${result.prepared.length} trial dir(s) (no headless kiro-cli). ` +
          `Run each in Kiro, then: poltergeist score <trialDir>\n`,
      );
    }
    return 0;
  } catch (err) {
    process.stderr.write(`haunt error: ${err instanceof Error ? err.message : String(err)}\n`);
    return 2;
  }
}

export async function runSuite(opts: SuiteOptions): Promise<number> {
  try {
    const results = await suite(opts);
    const written = results.filter((r) => r.report).length;
    process.stdout.write(
      `suite: ${results.length} cell(s), ${written} report(s) written to ${opts.out}\n`,
    );
    return 0;
  } catch (err) {
    process.stderr.write(`suite error: ${err instanceof Error ? err.message : String(err)}\n`);
    return 2;
  }
}

// Re-export the implementations LEAD's design names for direct use.
export { haunt } from './haunt.js';
export { suite } from './suite.js';
