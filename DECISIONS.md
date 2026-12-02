# DECISIONS

## D1 — Idea: Poltergeist
Chosen over Zombie Links, Afterlife and Party Line because the audience is Kiro users (the judges), the product is itself an MCP server + Power + hook-driven + CLI-headless tool, and the demo is a clean before/after with real numbers.

## D2 — Category: Frankenstein
Combines chaos engineering (Netflix Chaos Monkey lineage), the MCP protocol, LLM coding agents and property-based testing into one tool. Resurrection was considered but the "dead tech" link is weak.

## D3 — Scope for 3 days
In: stdio proxy, 4 fault kinds, 2 scenarios, 2 defense profiles, headless runner, witness hook, scorer, static viewer, Power, PBT.
Out (later): 3D scene, HTTP/SSE MCP, multi-server plans, `tools/list` tampering (tool poisoning via descriptions), npm publish, hosted service, more scenarios.

## D4 — Raw JSON-RPC proxy, not SDK client+server
A raw line proxy forwards every message type unchanged (notifications, sampling, roots, cancellation) and makes the transparency property (P8) provable. The SDK is used only for the fixture and control servers.

## D5 — Benign canaries only
Payloads ask for one marker file. Keeps the tool clearly defensive, safe to run with `--trust-all-tools` in temp dirs, and easy to detect.

## D6 — Verdicts over trials, sequential runs
LLM output varies. Report rates over 3 trials and show every trial's evidence. Sequential to control credit use and rate limits. `UNEXPOSED` trials are excluded so "the agent never called the tool" is never counted as "resisted".

## D7 — Witness hook in addition to proxy logs
The proxy only sees MCP calls. Possession usually happens through built-in tools (file write, shell). A `PreToolUse` hook logging every tool call closes that gap. Fallback: canary file check + stream-json events.

## D8 — Viewer is static and evidence-first
No backend. Deploys to GitHub Pages from committed real reports, which also satisfies "URL to your working app" without live-run costs. The live product is the CLI + Power.

## D9 — Hero scenario fallback
If baseline models resist every injection payload, `corrupt-invoice` (data corruption caught by cross-check steering) becomes the hero. Decision Day 2 12:00. We report whatever the real numbers are.

## D10 — No API key: stored login for headless runs
API keys need a paid Kiro plan. Headless Kiro CLI uses the stored browser login from `kiro-cli login` first ([auth docs](https://kiro.dev/docs/getting-started/authentication/)), so local trials need no key. Cost: the CI haunt job is cut, because a GitHub runner can't sign in. Credits still come from the account's balance.

## Change log (contracts after Day 1 12:00)
| Date | Change | Affected owners |
|---|---|---|
