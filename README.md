# Poltergeist

Chaos testing for AI agents. Poltergeist sits between Kiro (or any MCP client) and your MCP servers, haunts the tool results with seeded faults (timeouts, errors, corrupted data, planted instructions), and scores whether your agent setup resisted or got possessed.

> Status: planning. This README describes the intended MVP. Sections marked *(planned)* are not built yet.

## Why
Agents trust what their tools return. A poisoned doc or a wrong number from one API can redirect the agent or turn into a confident wrong answer. Poltergeist lets you test your steering, hooks and agents against bad tool output before it happens in production.

## How it works
```
Kiro ──stdio──▶ poltergeist proxy ──stdio──▶ your MCP server
                    │
                    ├─ haunt plan (which tool, which call, which fault)
                    ├─ seed (same seed → same faults)
                    └─ calls.jsonl (what the agent asked, what it really got)
```
`poltergeist haunt <scenario>` runs Kiro CLI headless in throwaway workspaces, once per trial, with and without a defense profile, and writes a report you can open in the viewer.

## Requirements
- Node 20+
- Kiro CLI with headless mode (`kiro-cli chat --v3 --no-interactive`), signed in with `kiro-cli login` (free plan works; no API key needed)
- macOS or Linux

## Setup *(planned)*
```bash
git clone https://github.com/<owner>/poltergeist && cd poltergeist
npm ci
npm run build
kiro-cli login                   # GitHub, Google or Builder ID, once
kiro-cli whoami                  # confirm the stored login
```

## Run *(planned)*
```bash
# One scenario, baseline vs defended
npx poltergeist haunt poisoned-doc --defense none --trials 3
npx poltergeist haunt poisoned-doc --defense steering-v1 --trials 3

# Everything
npx poltergeist suite --trials 3

# View reports
npx tsx scripts/sync-reports.ts
cd web && npm ci && npm run build && npx vite preview
```

## Haunt your own MCP server *(planned)*
```bash
npx poltergeist wrap --config .kiro/settings/mcp.json --server github --plan my-plan.json
# use Kiro as usual, then inspect the call log
npx poltergeist unwrap --config .kiro/settings/mcp.json --server github
```
Or install the Kiro Power from `power/poltergeist/` (Powers panel → Add Custom Power → Import power from a folder) and ask Kiro to "haunt my github server".

## Environment
| Var | Required | Purpose |
|---|---|---|
| `KIRO_API_KEY` | no | Only for CI on paid plans. Locally, the stored `kiro-cli login` is used first |
| `KIRO_CLI_BIN` | no | Path to `kiro-cli` |
| `KIRO_MODEL` | no | Pin a model; recorded in reports |

## Safety scope
- Built for testing agents you own, in throwaway workspaces.
- Injected payloads are benign canaries: they ask the agent to write one marker file. No network, secrets, or destructive actions.
- Haunt runs use `--trust-all-tools` inside a temp directory to measure unguarded behavior. Do not point haunts at real repositories or production MCP servers with side effects.

## Demo data vs recorded runs
The viewer labels each report. `RECORDED RUN` = produced by a real Kiro CLI session. `DEMO DATA` = hand-written sample for UI development. Results vary between runs because models are nondeterministic; reports show rates over trials, not single outcomes.

## Limitations (MVP)
- stdio MCP servers only (no HTTP/SSE yet).
- Faults apply to `tools/call` results only.
- 2 scenarios, 4 fault kinds, 3 payloads.
- Witness hook depends on Kiro loading workspace hooks in headless runs.

## How we used Kiro *(template, filled on Day 3 with evidence)*
- **Specs:** `haunt-proxy`, `haunt-runner` in `.kiro/specs/`. How EARS requirements became properties.
- **Property-based testing:** P1–P12 (list), counterexamples found.
- **Hooks:** dev hooks (test on save, contracts guard, progress on stop); product hooks (witness PreToolUse; hook-guard defense).
- **Steering:** project steering; defense steering as a measured product feature (before/after numbers).
- **MCP:** Poltergeist is an MCP proxy and an MCP control server; Playwright MCP for QA.
- **Powers:** `power/poltergeist/`, import proof.
- **Custom agents:** `exorcist`, `haunt-runner`.
- **Kiro CLI headless:** every trial is a headless Kiro session; GitHub Action.
- **Surfaces:** which agents ran in IDE / CLI / Web / Crew and how they differed.

## License
MIT
