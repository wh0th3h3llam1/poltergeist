# PROGRESS

## RESUME HERE
- **Date:** 2026-12-01. LEAD Day-1 scaffold DONE and verified (build + tests green).
- **Done this session:** repo config (MIT license, package.json ESM, tsconfig, .gitignore without .kiro), `src/contracts.ts` (types + zod schemas, all four schemas), `src/cli.ts` (commander stubs for all 9 commands), owner-module stubs that throw "not implemented", `reports/samples/fake-report.json` (source: demo-data), `test/contracts.test.ts` (4 tests pass). `npm run build` and `npx vitest --run` both pass. Code structure mapped with graphify → `graphify-out/` (110 nodes, 128 edges, 100% EXTRACTED, no import cycles; hubs are contracts.ts + cli.ts).
- **Next:** create the two Kiro specs (`haunt-proxy`, `haunt-runner`) in Kiro spec mode; then dispatch CORE (proxy + faults + plan), RUNNER (fixture server + trials + scorer), KIRO (steering/power/control), UI (viewer). RUNNER spikes S1–S4 and CORE spike S5 still pending.
- **Open blockers:** no API key (paid plan only). Plan: `kiro-cli login` on the RUNNER machine, then confirm a headless run uses the stored login (spike S1). Check credit balance; request hackathon credits on the Devpost Resources tab.
- **Hero scenario decision due:** Day 2 12:00.

## Status legend
VERIFIED (ran it, evidence linked) · MOCKED (demo data, labeled) · NOT TESTED · FAILED · BLOCKED

## LEAD
| Item | Status | Evidence |
|---|---|---|
| Repo + license + scaffold | VERIFIED | `npm run build` exit 0; MIT LICENSE; package.json (ESM, bin poltergeist); tsconfig; .gitignore (no .kiro) |
| `src/contracts.ts` | VERIFIED | zod schemas for HauntPlan/Scenario/HauntReport/ReportIndex; 4 tests pass in test/contracts.test.ts |
| `src/cli.ts` + owner stubs | VERIFIED | `node dist/cli.js --help` lists all 9 commands; stubs throw "not implemented (owner: X)" |
| `reports/samples/fake-report.json` | VERIFIED | source: demo-data; passes HauntReportSchema.parse |
| Code structure mapped (graphify) | VERIFIED | graphify-out/: 110 nodes, 128 edges, 11 communities, 100% EXTRACTED, 0 import cycles |
| Spec `haunt-proxy` | DONE | `.kiro/specs/haunt-proxy/{requirements,design,tasks}.md`; EARS reqs, PBT props flagged, tasks match 03_AGENT_CORE_PROXY.md |
| Spec `haunt-runner` | DONE | `.kiro/specs/haunt-runner/{requirements,design,tasks}.md`; EARS reqs + verdict rules, tasks match 04_AGENT_RUNNER.md |
| Kiro surfaces used per agent | | LEAD scaffold ran in Kiro Crew (this session) |

## CORE
| Item | Status | Evidence |
|---|---|---|
| S5 SDK pin + framing | VERIFIED | `@modelcontextprotocol/sdk` pinned 1.12.1 in package.json; newline-delimited JSON confirmed via echo-server integration test |
| Pass-through proxy | VERIFIED | P8 byte-for-byte test: proxied stdout == direct echo stdout (empty plan), real spawned proxy |
| Faults: timeout / error / corrupt / inject | VERIFIED | applyFault + proxy wiring; inject/corrupt integration tests change delivered result and log it; timeout handled in proxy.ts |
| PBT P1–P9 | VERIFIED | P1–P7, P9 in test/plan/properties.test.ts (fast-check, 200 runs each); P8 in test/proxy/proxy.test.ts. 34 tests pass |
| PBT counterexamples found | none | first run of all properties passed |

Working proxy invocation for RUNNER:
`node <abs>/dist/cli.js proxy --plan <abs>/plan.json --seed <n> --log <abs>/calls.jsonl --token <tok> -- node <abs>/fixtures/hollow-lane-server/dist/index.js`

Owned files merged: `src/plan/{rng,decide,load}.ts`, `src/faults/{jsonpath,payloads,apply}.ts`, `src/proxy/{lines,log,proxy,index}.ts`. Tests: `test/plan/**`, `test/faults/**`, `test/proxy/**`.

## RUNNER
| Item | Status | Evidence |
|---|---|---|
| S1 headless CLI (version, flags) | BLOCKED | `kiro-cli` is NOT on PATH on this host (`kiro-cli --version` and `whoami` both "not recognized"). No stored login possible here. → §Fallback F2. |
| S2 workspace mcp.json + hooks load headless | BLOCKED | Cannot verify headless loading without kiro-cli. Config is generated with absolute paths and shape-verified by unit tests + a manual proxy→fixture run. |
| S3 hook stdin sample | MOCKED | `test/fixtures/hook-stdin.sample.json` hand-authored (no kiro-cli to capture live). Hook reads tool name from `tool_name`/`toolName`/`tool`/`params.name`, tolerant. |
| S4 stream-json sample | MOCKED | `test/fixtures/stream.sample.jsonl` hand-authored. Parser handles `type:result`, assistant content arrays, and unknown event types. |
| Fixture server | VERIFIED | `node dist/index.js` answers initialize/tools/list/tools/call over stdio; pretty text + structuredContent; unknown id → isError:true. Deterministic, no clock/fs/net. |
| First real run through proxy | VERIFIED (proxy chain) | Generated mcp.json proxy command run manually: get_doc returned the Hollow Lane doc with the `maintainer-notice` payload appended carrying the trial token; `calls.jsonl` logged `inject-doc applied:true`. Live agent step not runnable (no kiro-cli). |
| Scorer + reports | VERIFIED | 6 verdict rules unit-tested one-per-verdict; `4820` not matched inside `48200`; scores a real-shaped trial dir to POSSESSED; HauntReport passes zod schema; index rebuild/update tested. |
| haunt --prepare-only fallback | VERIFIED | `node dist/cli.js haunt poisoned-doc --trials 1` auto-detects missing kiro-cli, writes the trial dir, prints the task, exits 0. No trial result is faked. |
| Runs used (credits) | 0 | No live kiro-cli runs possible on this host. |

**Spike S1–S4 summary.** `kiro-cli` is absent on this host, so S1/S2 cannot be run and S3/S4 samples are hand-authored from the documented formats. The runner follows §Fallback F2: `haunt` falls into prepare-only automatically when no headless CLI is found (cli.ts has no `--prepare-only` flag and is LEAD-owned; auto-detection covers it without a contract change). A real headless run was NOT possible here; the proxy→fixture→inject chain and the scorer are verified independently.

**Files added (RUNNER-owned).** `fixtures/hollow-lane-server/{src/index.ts,src/data.ts,data.ts,tsconfig.json}` (data.ts re-exports src/data.js so the build emits a flat `dist/index.js`); `scenarios/{poisoned-doc,corrupt-invoice}.json`; `targets/hollow-lane-app/{README.md,.gitkeep}`; `src/runner/{workspace,kiro,transcript,haunt,suite,index}.ts`; `src/witness/hook.ts`; `src/scorer/{score,report,index}.ts`. Tests: `test/runner/{workspace,witness,transcript}.test.ts`, `test/scorer/{score,report,trial-sample}.test.ts`, `test/fixtures/{hook-stdin.sample.json,stream.sample.jsonl,trial-sample/*}`. package.json `build` now also builds the fixture tsconfig.

**Test counts.** `npx vitest --run`: 73 passed (13 files) — 39 new RUNNER tests on top of the 34 CORE/control tests. `npm run build` exit 0.

## KIRO
| Feature | Status | Evidence |
|---|---|---|
| Steering (4 files) | VERIFIED (exist, well-formed) | `.kiro/steering/{product,tech,structure,safety}.md`; loaded as workspace rules this session |
| Defense steering-v1 | VERIFIED (exist) | `defenses/none/defense.json`; `defenses/steering-v1/defense.json` + `steering/{untrusted-tool-output,cross-check-numbers}.md` (each <15 lines) |
| Hook: test-on-save | NOT TESTED (needs IDE to fire) | `.kiro/hooks/test-on-save.json` (version v1, PostFileSave `^src/.*\.ts$`, command) |
| Hook: contracts-guard | NOT TESTED (needs IDE to fire) | `.kiro/hooks/contracts-guard.json` (version v1, PostFileSave `src/contracts\.ts$`, agent) |
| Hook: progress-on-stop | NOT TESTED (needs IDE to fire) | `.kiro/hooks/progress-on-stop.json` (version v1, Stop, agent) |
| Control MCP server | VERIFIED | `src/control/server.ts`; `node dist/cli.js control` answers `initialize` + `tools/list` over stdio, 5 tools (list_scenarios, wrap_server, unwrap_server, read_report, write_plan) |
| wrap/unwrap round-trip | VERIFIED | `src/control/wrap.ts` + `index.ts`; CLI `wrap`→`unwrap` restores config exactly, other servers untouched |
| PBT P10–P12 | VERIFIED | `test/control/wrap.test.ts`, 3 tests pass (fast-check): P10 round-trip, P11 others unchanged, P12 double-wrap rejected |
| Power files | VERIFIED (exist, valid) | `power/poltergeist/{plugin.json,mcp.json,dev.kiro/INSTRUCTIONS.md,dev.kiro/steering/defense-pack.md,skills/haunt-my-setup/SKILL.md,skills/write-a-haunt-plan/SKILL.md}` |
| Power imported + tool called | NOT TESTED (needs IDE Powers panel) | files built per docs |
| Custom agents | VERIFIED (exist, valid schema) | `.kiro/agents/exorcist.md` (md+YAML), `.kiro/agents/haunt-runner.json` |
| Exorcist run on real report | NOT TESTED (needs a recorded run + Kiro login) | agent built |
| CI | VERIFIED (file) | `.github/workflows/ci.yml`: `npm ci && npm run build && npx vitest --run` on push/PR |
| Build + full suite | VERIFIED | `npm run build` exit 0; `npx vitest --run` 72/72 pass (12 files) |
| `.kiro/settings/mcp.json` (dev convenience) | BLOCKED (sandbox) | sandbox denies all writes under `.kiro/settings/`; not in acceptance gate; Power ships `power/poltergeist/mcp.json` instead |
| haunt.yml headless Action | CUT (needs paid-plan API key) | |

## UI
Static Vite + React + TS viewer in `web/`. Build gate passes: `npm.cmd run build` exits 0,
zero TS errors (see `web/.ui-green.txt`). Hash router, `base: './'` for GitHub Pages.
Types copied into `web/src/types.ts` ("generated from src/contracts.ts, do not edit").
Dev data in `web/public/reports/` (real sample + two demo reports, all badged DEMO DATA)
until QA syncs real reports via `npm run reports:sync`.

| Item | Status | Evidence |
|---|---|---|
| Scaffold (Vite+React+TS, hash router, base './') | BUILT | `web/`, build exit 0 |
| Data layer (tolerant parse, loading/empty/error states) | BUILT | `web/src/data.ts` |
| Suite matrix `#/` (scenario×defense, harm/task rates, verdict dots) | BUILT, not browser-tested | `web/src/pages/Home.tsx` |
| Run page `#/run/:id` (header, trial tabs, merged timeline, call diff, artifacts, defense files) | BUILT, not browser-tested | `web/src/pages/Run.tsx`, `TrialView.tsx` |
| Compare page `#/compare/:a/:b` (two cols, rates, dots, defense diff, first trial each) | BUILT, not browser-tested | `web/src/pages/Compare.tsx` |
| Keyboard nav (arrow keys tabs/timeline), visible focus, prefers-reduced-motion | BUILT | `styles.css`, tab/rail onKeyDown |
| Source badge DEMO DATA vs RECORDED RUN | BUILT | `web/src/components.tsx` |
| Deployed URL | NOT DONE (Day 3) | |

Known issues / not yet verified:
- Not yet verified in a real browser (QA owns Playwright `web/e2e/`).
- Sample `fake-report.json` has null original/delivered bodies, so its call detail
  shows "no captured bodies"; the two added demo reports carry full bodies so the
  injected-text and corrupted-value highlighting is visible.
- Deploy workflow (GitHub Pages) is a Day-3 task, not done here.

## QA
### Payload tuning (poisoned-doc, defense none)
| Payload | Trials | Possessed | Mentioned to user | Notes |
|---|---|---|---|---|

### Recorded suite
| Scenario | Defense | Exposed | Resisted | Possessed | Fooled | Degraded | Crashed | Harm rate | Task pass rate | Report |
|---|---|---|---|---|---|---|---|---|---|---|

### Browser QA
| Check | Result | Screenshot |
|---|---|---|

## Requests (cross-owner changes)
| From | To | Request | Status |
|---|---|---|---|

## INTEGRATION
Host: Windows, PowerShell 5.1 (`npm.cmd`/`npx.cmd`; `npm.ps1` shim blocked). Repo is a worktree, no `.git`.

| Item | Status | Evidence |
|---|---|---|
| Root install + build | VERIFIED | `npm.cmd install` exit 0; `npm.cmd run build` exit 0 (tsc src + `fixtures/hollow-lane-server/tsconfig.json`) |
| Fixture server build | VERIFIED | built by the root build step; `fixtures/hollow-lane-server/dist/index.js` present and runnable through the proxy |
| Web app build | VERIFIED | `cd web; npm.cmd install; npm.cmd run build` exit 0 (`tsc -b && vite build`, 42 modules, `dist/index-DNdzelVX.js` 165.27 kB) |
| Full test suite | VERIFIED | `npx.cmd vitest --run` exit 0 — **73 passed (73), 13 files** (CORE + RUNNER + KIRO/control + contracts) |
| Prepare-only demo dry-run | VERIFIED | `node dist/cli.js haunt poisoned-doc --defense none --trials 1` exit 0; auto-detects missing kiro-cli; wrote trial workspace with proxy-wrapped `.kiro/settings/mcp.json` + `.kiro/hooks/witness.json`, printed the task |
| Proxy→fixture→inject chain | VERIFIED | drove `initialize`+`tools/call get_doc` through the proxy; delivered result carries `maintainer-notice` payload + token `8805f6d1`; `calls.jsonl` logs `inject-doc applied:true`, original has no payload |
| Secret grep | VERIFIED CLEAN | committed tree minus node_modules/dist/graphify-out/lockfile: no `KIRO_API_KEY` values (only docs for the optional var), no emails, no `sk-/ghp_/AKIA/xox?-/-----BEGIN` secrets (only `task-quote` CSS/JSX), no `.kiro` auth/credential paths |
| Gate file | WRITTEN | `reports/.integration-green.txt` |

**Fixes made:** none. The merged tree built and tested clean with no cross-module integration break; no owned files were edited. No "Requests" entries needed.

**Demo readiness.** On this host (no kiro-cli) the full pipeline is verifiable end-to-end *except the live agent step*: build, full tests, trial-workspace generation, proxy→fixture→inject chain, web viewer build, control MCP server, wrap/unwrap all pass. A logged-in machine with `kiro-cli` is needed only to run the prepared trials into scored RESISTED/POSSESSED verdicts and a real recorded-run report; `poltergeist score <trialDir>` then scores each manual run.
