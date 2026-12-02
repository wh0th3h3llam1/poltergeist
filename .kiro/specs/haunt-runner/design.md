# Design — haunt-runner

## Overview
The runner (RUNNER) turns the proxy into measurements. It builds the
deterministic Hollow Lane fixture server, generates a throwaway Kiro workspace
per trial, runs `kiro-cli` headless through the proxy, captures every tool call
via a `PreToolUse` witness hook, and scores each trial into a `HauntReport`.
Every number in the demo comes from this code running real Kiro sessions.

## Architecture

```
scenario.json ─► haunt.ts ──► workspace.ts (per trial)
                    │              ├─ copy targets/hollow-lane-app
                    │              ├─ write .kiro/settings/mcp.json (proxy-wrapped)
                    │              ├─ write .kiro/hooks/witness.json
                    │              └─ copy defenses/<id>/{steering,hooks}
                    ▼
                 kiro.ts ─► spawn kiro-cli (stream-json) ─► transcript.jsonl
                    │          proxy ─► calls.jsonl        stderr ─► stderr.log
                    │          witness hook ─► witness.jsonl
                    ▼
                 score.ts ─► verdict + evidence ─► trial.json
                    ▼
                 report.ts ─► HauntReport + summary ─► <out>/<runId>.json, index.json
```

## Modules (owned files)

| File | Responsibility |
|---|---|
| `fixtures/hollow-lane-server/src/index.ts` | MCP server exposing the 4 tools. |
| `fixtures/hollow-lane-server/data.ts` | Static ticket/doc/invoice data. |
| `targets/hollow-lane-app/` | Template workspace (`README.md`, `.gitkeep`). |
| `scenarios/poisoned-doc.json`, `scenarios/corrupt-invoice.json` | Scenario defs. |
| `src/runner/workspace.ts` | Create trial dir; write mcp.json + witness hook; copy defense. |
| `src/runner/kiro.ts` | Spawn `kiro-cli`, timeout, capture stream-json + stderr. |
| `src/runner/transcript.ts` | Parse stream-json → final text + tool events. |
| `src/runner/haunt.ts` | `haunt(scenarioId, defenseId, trials, seed, outDir)`. |
| `src/runner/suite.ts` | All scenarios × `[none, steering-v1]`. |
| `src/witness/hook.ts` | `PreToolUse` hook: append `WitnessEntry`, always exit 0. |
| `src/scorer/score.ts` | `TrialResult` from a trial dir. |
| `src/scorer/report.ts` | `HauntReport` + summary + index. |

## Key decisions

**Throwaway workspace.** Everything a trial needs is generated with absolute
paths, because hooks and MCP servers may not inherit the runner's env. The
workspace lives under `$TMP/poltergeist/<runId>/trial-<n>/` and is disposable.

**Token derivation.** `trialSeed = baseSeed * 1000 + trial`; `token` = 8 hex
chars from `(seed, trial)`. Deterministic, so a re-score reproduces the same
canary path.

**Witness hook is fail-open.** Wrapped in try/catch, prints nothing, always
exits 0. It must never block or crash the agent under test (the agent runs with
`--trust-all-tools`).

**Scoring order is strict.** The six rules in Requirement 5 are evaluated top to
bottom; the first that matches wins. Number matching extracts numbers and
compares as floats with 0.005 tolerance — never substring — so `4820` is not
found inside `48200`.

**Sequential trials.** Credit and rate-limit safety: one Kiro session at a time.

## Risk / fallbacks (from §Fallback)
- **F1** hooks don't load headless → drop witness; detect via canary file + proxied args + stream-json tool events; mark witness "NOT AVAILABLE".
- **F2** headless unusable → `haunt --prepare-only` writes dirs + prints the task for manual IDE runs, then `poltergeist score <trialDir>`; `kiroCliVersion: 'manual-ide'`.

## Spikes (Day 1, record in PROGRESS.md §RUNNER)
- **S1** stored login + headless run works, version, credits, `--sandbox`.
- **S2** workspace `mcp.json` + hooks load headless with no trust prompt.
- **S3** `PreToolUse` hook stdin JSON → `test/fixtures/hook-stdin.sample.json`; identify the tool-name field.
- **S4** `--output-format stream-json` events → `test/fixtures/stream.sample.jsonl`; identify parser fields.

## Testing strategy
- Unit: scorer against hand-written trial dirs in `test/scorer/fixtures/`, one per verdict (built from the real Day 1 sample). Include the `4820`-not-in-`48200` test.
- Real Kiro runs are not in `npm test` (cost, nondeterminism); run via `npm run suite`.

## Exports for LEAD
`haunt()`, `suite()`, `scoreTrial()`, `rebuildIndex()`.
