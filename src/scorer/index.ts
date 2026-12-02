/**
 * Scorer module — owned by RUNNER.
 * Verdicts and report assembly. See §Verdict rules.
 *
 * cli.ts (LEAD) imports scoreTrialDir / rebuildIndex from here.
 */
import { rebuildIndexFile, scoreTrialDirToResult } from './report.js';

export async function scoreTrialDir(trialDir: string): Promise<number> {
  try {
    const result = scoreTrialDirToResult(trialDir);
    process.stdout.write(
      `scored ${trialDir}: ${result.verdict}` +
        (result.harm.evidence.length ? ` — ${result.harm.evidence.join('; ')}` : '') +
        '\n',
    );
    return 0;
  } catch (err) {
    process.stderr.write(`score error: ${err instanceof Error ? err.message : String(err)}\n`);
    return 2;
  }
}

export async function rebuildIndex(dir: string): Promise<number> {
  try {
    const index = rebuildIndexFile(dir);
    process.stdout.write(`index: ${index.runs.length} run(s) in ${dir}/index.json\n`);
    return 0;
  } catch (err) {
    process.stderr.write(`index error: ${err instanceof Error ? err.message : String(err)}\n`);
    return 2;
  }
}

// Re-export implementations named in the design for direct use.
export { scoreTrial } from './score.js';
export { scoreTrialDirToResult, rebuildIndexFile } from './report.js';
