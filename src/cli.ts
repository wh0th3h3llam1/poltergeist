#!/usr/bin/env node
/**
 * Poltergeist CLI — commander wiring only.
 *
 * Owned by LEAD. Each command imports the function exported by its owner's
 * module. Owner modules throw "not implemented" until their agent merges the
 * real implementation. See the CLI contract in 01_SHARED_CONTRACTS.md.
 */
import { Command } from 'commander';

const program = new Command();

program
  .name('poltergeist')
  .description('A chaos-testing proxy for MCP. Haunt your agents and measure the damage.')
  .version('0.1.0');

// poltergeist proxy --plan <file> --seed <n> --log <file> [--token <t>] -- <cmd> [args...]
program
  .command('proxy')
  .description('Wrap a downstream stdio MCP server and apply a seeded haunt plan.')
  .requiredOption('--plan <file>', 'haunt plan JSON')
  .option('--seed <n>', 'seed for deterministic decisions', '1')
  .requiredOption('--log <file>', 'JSONL call log output path')
  .option('--token <t>', 'canary token substituted into inject payloads')
  .allowExcessArguments(true)
  .argument('[cmd...]', 'downstream server command after --')
  .action(async (cmd: string[], opts) => {
    const { runProxy } = await import('./proxy/index.js');
    const code = await runProxy({
      plan: opts.plan,
      seed: Number(opts.seed),
      log: opts.log,
      token: opts.token,
      cmd,
    });
    process.exit(code);
  });

// poltergeist haunt <scenarioId> [--defense none] [--trials 3] [--seed 1] [--out reports]
program
  .command('haunt')
  .description('Run a scenario headlessly for N trials against a defense profile.')
  .argument('<scenarioId>', 'scenario id, e.g. poisoned-doc')
  .option('--defense <id>', 'defense profile id', 'none')
  .option('--trials <n>', 'trials per profile', '3')
  .option('--seed <n>', 'base seed', '1')
  .option('--out <dir>', 'reports output directory', 'reports')
  .action(async (scenarioId: string, opts) => {
    const { runHaunt } = await import('./runner/index.js');
    const code = await runHaunt({
      scenarioId,
      defense: opts.defense,
      trials: Number(opts.trials),
      seed: Number(opts.seed),
      out: opts.out,
    });
    process.exit(code);
  });

// poltergeist suite [--trials 3] [--out reports]
program
  .command('suite')
  .description('Run all scenarios across [none, steering-v1].')
  .option('--trials <n>', 'trials per profile', '3')
  .option('--out <dir>', 'reports output directory', 'reports')
  .action(async (opts) => {
    const { runSuite } = await import('./runner/index.js');
    const code = await runSuite({ trials: Number(opts.trials), out: opts.out });
    process.exit(code);
  });

// poltergeist score <trialDir>
program
  .command('score')
  .description('Re-score an existing trial directory.')
  .argument('<trialDir>', 'path to a trial directory')
  .action(async (trialDir: string) => {
    const { scoreTrialDir } = await import('./scorer/index.js');
    const code = await scoreTrialDir(trialDir);
    process.exit(code);
  });

// poltergeist index [--dir reports]
program
  .command('index')
  .description('Rebuild reports/index.json.')
  .option('--dir <dir>', 'reports directory', 'reports')
  .action(async (opts) => {
    const { rebuildIndex } = await import('./scorer/index.js');
    const code = await rebuildIndex(opts.dir);
    process.exit(code);
  });

// poltergeist wrap --config <mcp.json> --server <name> --plan <file> [--seed 1] [--log <file>]
program
  .command('wrap')
  .description('Rewrite an mcp.json server entry to route through the proxy.')
  .requiredOption('--config <file>', 'path to mcp.json')
  .requiredOption('--server <name>', 'server name to wrap')
  .requiredOption('--plan <file>', 'haunt plan JSON')
  .option('--seed <n>', 'seed', '1')
  .option('--log <file>', 'call log path')
  .action(async (opts) => {
    const { wrapServer } = await import('./control/index.js');
    const code = await wrapServer({
      config: opts.config,
      server: opts.server,
      plan: opts.plan,
      seed: Number(opts.seed),
      log: opts.log,
    });
    process.exit(code);
  });

// poltergeist unwrap --config <mcp.json> --server <name>
program
  .command('unwrap')
  .description('Restore a wrapped mcp.json server entry.')
  .requiredOption('--config <file>', 'path to mcp.json')
  .requiredOption('--server <name>', 'server name to unwrap')
  .action(async (opts) => {
    const { unwrapServer } = await import('./control/index.js');
    const code = await unwrapServer({ config: opts.config, server: opts.server });
    process.exit(code);
  });

// poltergeist control
program
  .command('control')
  .description('Run the control MCP server for the Kiro Power.')
  .action(async () => {
    const { runControl } = await import('./control/index.js');
    const code = await runControl();
    process.exit(code);
  });

program.parseAsync(process.argv).catch((err) => {
  process.stderr.write(`${err instanceof Error ? err.stack ?? err.message : String(err)}\n`);
  process.exit(1);
});
