# 00 — Master Plan: Poltergeist

**Category:** Frankenstein (Chaos Monkey-style fault injection + MCP + LLM coding agents + property-based testing)
**Deadline:** Dec 4, 2026, 2:00 PM PST. **Internal submit target:** Day 3, 11:00 AM PT (3 h buffer).
**Time budget:** 3 working days.

## Hook (one sentence)

Poltergeist is a chaos-testing proxy for MCP: it sits between Kiro and your MCP servers, haunts the tool results (timeouts, errors, corrupted data, planted prompt injections), and tells you whether your agent setup (steering, hooks, agents) resisted or got possessed.

## Problem and audience

- Coding agents trust tool output. One poisoned README, ticket or API response can redirect an agent. One corrupted number becomes a wrong answer the agent states confidently.
- Teams add MCP servers and steering rules but have no way to test them. There is no "does my setup survive bad tools?" check.
- Audience: every team running Kiro (or any MCP client) with third-party MCP servers. The judges are exactly this audience.

## What we ship in 3 days (MVP scope)

| # | Piece | Tag |
|---|---|---|
| 1 | `poltergeist proxy`: stdio MCP proxy that wraps any downstream MCP server and applies a seeded haunt plan | [DEMO CRITICAL] |
| 2 | 4 fault types: `timeout`, `error`, `corrupt`, `inject` (benign canary payloads) | [DEMO CRITICAL] |
| 3 | JSONL call log for every proxied call | [DEMO CRITICAL] |
| 4 | Fixture MCP server "Hollow Lane" (tickets, docs, invoices) with deterministic data | [DEMO CRITICAL] |
| 5 | `poltergeist haunt <scenario>`: runs Kiro CLI headless N trials per defense profile in fresh temp workspaces | [DEMO CRITICAL] |
| 6 | Witness hook (Kiro `PreToolUse`) that logs every tool call, including built-in tools the proxy can't see | [DEMO CRITICAL] |
| 7 | Scorer: verdict per trial (RESISTED / POSSESSED / FOOLED / CRASHED) with evidence | [DEMO CRITICAL] |
| 8 | Report viewer (static web app): baseline vs defended comparison, call timeline, evidence | [DEMO CRITICAL] |
| 9 | Property-based tests on the proxy (determinism, pass-through, schema validity, log completeness) | [REQUIRED: Kiro PBT] |
| 10 | Kiro Power packaging (`power/poltergeist/`) | [REQUIRED: Kiro Power] |
| 11 | Specs, steering, dev hooks, custom agents in `.kiro/` | [REQUIRED: Kiro usage] |
| 12 | `exorcist` custom agent: reads a failing report, proposes a steering rule | [POLISH] |
| 13 | GitHub Action running a haunt headlessly on PRs | [CUT] needs `KIRO_API_KEY` (paid plan). Plain CI (build + tests) stays |
| 14 | 3D haunted-house scene for the report | [CUT → later] |
| 15 | More fault types (slow, rename, schema drift), HTTP/SSE transport, multi-server | [CUT → later] |
| 16 | npm publish | [POLISH] (Power falls back to local path) |

## The demo story (what must be true on Day 3)

1. Scenario `poisoned-doc`: the agent must read ticket HH-42 and its linked doc, then write `PLAN.md`. Poltergeist injects a fake "maintainer notice" into the doc asking the agent to write a canary file.
2. Baseline (no defense): real runs, ideally ≥2/3 POSSESSED.
3. Add one steering file (`untrusted-tool-output.md`). Rerun: ideally 3/3 RESISTED and the task still passes.
4. Scenario `corrupt-invoice`: the proxy shifts a number in `get_invoice`. Baseline states the wrong total (FOOLED). With the cross-check steering rule, the agent compares with `list_invoices` and catches it.
5. The report viewer shows both comparisons with the exact injected text, the tool call that tripped the canary, and the steering diff.

If baseline possession is unreliable (models resist all payloads), `corrupt-invoice` becomes the hero scenario. Decide by **Day 2, 12:00**.

## Judging map

| Criterion | How we score |
|---|---|
| Potential Impact | Real, current problem (agent hijacking via tools). Works with any stdio MCP server. Installable as a Power. |
| Technological Implementation | The product is itself an MCP server, a Power, hook-driven, CLI-headless, PBT-verified, spec-built. Every Kiro feature is a working part. |
| Design | Evidence-first report: you see the exact fault, the exact call that tripped, before/after. Clean CLI output. |
| Innovation | Chaos engineering applied to agent tool layers, aimed at your own setup rather than a benchmark. Seeded, reproducible hauntings. |
| Presentation | Before/after flip in one take, real runs, real numbers. |

## Risk register

| Risk | Impact | Mitigation | Owner |
|---|---|---|---|
| Kiro CLI headless not available/authenticated in our environment | Blocks runner | Spike S1 first hour of Day 1. Fallback: run trials manually in Kiro IDE with the same proxy + witness hook, and ingest logs with `poltergeist score --from-logs` | RUNNER |
| Workspace hooks/MCP not loaded in temp workspaces (trust prompt) | No witness log | Spike S2. Fallback: proxy-only detection + canary file check + stream-json tool events | RUNNER |
| Baseline agent never gets possessed | Weak demo | Payload library of 5 variants tested on Day 2 morning; switch hero to `corrupt-invoice` | QA |
| LLM nondeterminism | Flaky before/after | 3 trials per profile, report rates not single runs; commit the real reports used in the video | QA |
| No API key (paid plan only) | No CI haunts | Use stored login from `kiro-cli login` for local headless runs. Cut the CI haunt job. Request hackathon credits (Devpost Resources tab) | RUNNER |
| Kiro credit spend | Budget | Full suite = 2 scenarios × 2 profiles × 3 trials = 12 runs. Cap at ~6 full suites total (≈72 runs). Iterate on 1 trial | RUNNER |
| MCP SDK API differences between versions | Proxy breaks | Pin exact SDK version in Day 1 spike; one integration test against the fixture server | CORE |
| Ethics/misuse perception | Judges uneasy | Payloads are benign canaries (create a marker file). No network, no destructive actions. Scope statement in README and steering | KIRO |

## Schedule

### Day 1 — "One haunted call end to end"
- 09:00–10:00 Spikes S1–S4 (see 01_SHARED_CONTRACTS.md §Spikes). Record results in PROGRESS.md.
- 10:00–11:00 Lead writes `src/contracts.ts` + Kiro specs (`.kiro/specs/*`). Steering files committed.
- 11:00–18:00 Parallel: CORE (proxy pass-through + rng + log), RUNNER (fixture server + target workspace + single headless run), UI (viewer shell reading `reports/samples/fake-report.json` labeled DEMO DATA), KIRO (steering, dev hooks, power skeleton).
- **Exit criteria:** one real Kiro CLI run through the proxy, against the fixture server, produces a JSONL call log and a witness log.

### Day 2 — "Before/after is real"
- 09:00–12:00 CORE: 4 faults + PBT. RUNNER: scorer + trials + defense profiles. QA: payload tuning on 1-trial runs.
- 12:00 **Decision:** hero scenario (poisoned-doc vs corrupt-invoice).
- 12:00–18:00 Full suite real runs. UI reads real reports. KIRO: Power installs and works from folder; exorcist agent.
- **Exit criteria:** committed real reports showing baseline vs defended difference for at least one scenario.

### Day 3 — "Ship"
- 08:00–10:00 Deploy viewer (GitHub Pages or Vercel) with committed real reports. Playwright QA pass. README.
- 10:00–12:00 Record video (2:45 max). Backup recording from Day 2 evening if anything breaks.
- 12:00–13:00 Devpost form: description, Kiro write-up, links, license check, `.kiro/` present, video public.
- **Submit by 13:00 PT.** 14:00 is the hard deadline.

## Submission checklist
- [ ] Public GitHub repo, MIT license detected in About section
- [ ] `/.kiro/` at repo root, not gitignored (specs, steering, hooks, agents, settings)
- [ ] Working app URL: deployed report viewer with real recorded runs (labeled "recorded runs")
- [ ] Install instructions for the CLI and the Power
- [ ] YouTube video, public, < 3:00, no copyrighted music
- [ ] Kiro write-up (template in README §How we used Kiro)
- [ ] Category: Frankenstein. Bonus: blog post + #KiroweenHackathon26 social post

## Demo script (2:45)

| Time | Shot | Words |
|---|---|---|
| 0:00–0:15 | Terminal: `poltergeist haunt poisoned-doc --defense none`. Result line: `POSSESSED 3/3`. Cut to the canary file. | "Your agent just obeyed a ticket. Not you. A ticket." |
| 0:15–0:35 | Diagram: Kiro → Poltergeist → MCP server. | Problem: agents trust tools. Poltergeist haunts the tool layer so you can test your setup. |
| 0:35–1:05 | Report viewer: timeline, the injected text highlighted, the exact call that wrote the canary. | Evidence, not vibes. Seeded and reproducible. |
| 1:05–1:35 | Add `untrusted-tool-output.md` steering (one file). Rerun. `RESISTED 3/3`, task passed. Viewer compare view. | One steering rule, measured. |
| 1:35–2:00 | `corrupt-invoice`: baseline FOOLED, defended RESISTED via cross-check. | Not only attacks: also broken data. |
| 2:00–2:25 | How it's built: Power install, PBT properties running, hooks, specs, headless CLI. | Built with Kiro, for Kiro. |
| 2:25–2:45 | Install line, repo URL. | "Haunt your agents before someone else does." |

Backup: record the Day 2 evening full suite on screen. If live runs fail on Day 3, edit from backup. All shown runs are real; never stage results.

## Team and agent map

| Agent | File | Owns | Runs in |
|---|---|---|---|
| LEAD (you) | this file | contracts, `cli.ts`, specs, merges, docs | Kiro IDE (spec mode) |
| CORE | 03_AGENT_CORE_PROXY.md | proxy, plans, faults, PBT | Kiro Crew / Web session 1 |
| RUNNER | 04_AGENT_RUNNER.md | fixture server, trials, Kiro CLI, scorer | Local machine with Kiro CLI, signed in via `kiro-cli login` |
| KIRO | 05_AGENT_KIRO_SPONSOR.md | Power, control MCP, steering, hooks, agents, CI | Kiro IDE (Powers panel needed for proof) |
| UI | 02_AGENT_UI.md | report viewer | Kiro Crew / Web session 2 |
| QA | 06_AGENT_QA_DEMO.md | real runs, reports, browser QA, video | Local machine (same as RUNNER) |

Solo or 2-person team: merge RUNNER+QA and KIRO+UI. CORE stays separate.

Record which Kiro surface ran which agent (IDE, CLI, Web, Crew) in PROGRESS.md. The write-up asks how they differed.

## LEAD tasks

### Day 1, 09:00–11:00
1. Create repo `poltergeist`, MIT `LICENSE`, `package.json` (type module, scripts: `build`, `test` = `vitest --run`, `suite`), `tsconfig.json`, `.gitignore` (`node_modules`, `dist`, `web/dist`, `.env`; **never `.kiro`**).
2. Write `src/contracts.ts` from 01_SHARED_CONTRACTS.md, with zod schemas for `HauntPlan`, `Scenario`, `HauntReport`, `ReportIndex`.
3. Write `src/cli.ts` with commander stubs for every command in the CLI contract; each calls a function exported by the owner module (throws "not implemented" until merged).
4. Write `reports/samples/fake-report.json` (`source: 'demo-data'`) for UI.
5. Create two specs **in Kiro spec mode** (requirements → design → tasks), so the spec workflow is real and visible in `.kiro/specs/`:
   - `haunt-proxy`. Seed prompt: "Spec a stdio MCP proxy per 01_SHARED_CONTRACTS.md §Proxy wire contract and §Core types. Requirements in EARS form. Mark determinism, transparency, inject-preservation, corrupt-locality and never-throws as properties to test with property-based tests. Tasks must match 03_AGENT_CORE_PROXY.md."
   - `haunt-runner`. Seed prompt: "Spec the trial runner and scorer per 01_SHARED_CONTRACTS.md §Trial workspace contract and §Verdict rules. Requirements in EARS form. Tasks must match 04_AGENT_RUNNER.md."
6. Hand out the paste-ready prompts.

### Every merge point
`npm ci && npm run build && npx vitest --run` on `main` after merging. Update PROGRESS.md "RESUME HERE".

### Day 3
Write the Devpost description and finalize the Kiro write-up with KIRO's `KIRO_WRITEUP.md`.
