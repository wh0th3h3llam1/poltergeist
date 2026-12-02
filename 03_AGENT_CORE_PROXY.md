# 03 — Agent CORE: Proxy, Haunt Plans, Faults, PBT

## Mission
Build the stdio MCP proxy that applies seeded faults to `tools/call` responses, plus the pure `decide()` and `applyFault()` functions and their property-based tests. This is the heart of the product. It must be transparent when no fault is selected and fully reproducible from a seed.

## Read First
1. `01_SHARED_CONTRACTS.md` (§Core types, §Proxy wire contract, §Payload library)
2. `src/contracts.ts`
3. `.kiro/steering/*.md`
4. `.kiro/specs/haunt-proxy/` (requirements, design, tasks; LEAD creates on Day 1 in Kiro spec mode)

## Dependencies
- LEAD: `src/contracts.ts`, `package.json`, `tsconfig.json` (Day 1 10:00).
- RUNNER: fixture server build for the integration test (Day 1 ~14:00). Until then, test against a 20-line echo server in `test/proxy/echo-server.ts`.

## Owned Files
```
src/plan/rng.ts            seeded RNG + hashing
src/plan/decide.ts         decide()
src/plan/load.ts           load + zod-validate a plan file
src/faults/apply.ts        applyFault()
src/faults/jsonpath.ts     minimal dotted-path get/set (a.b.0.c)
src/faults/payloads.ts     payload library
src/proxy/proxy.ts         runProxy(opts)
src/proxy/lines.ts         line splitter (handles chunk boundaries)
src/proxy/log.ts           CallLogEntry writer
test/plan/**  test/faults/**  test/proxy/**
```

## Do Not Touch
`src/contracts.ts`, `src/cli.ts` (request wiring in PROGRESS.md), `src/runner/**`, `src/scorer/**`, `fixtures/**`, `web/**`, `.kiro/**`.

## Tasks

### Day 1
1. **[DEMO CRITICAL] Spike S5** (≤30 min). Pin MCP SDK version for RUNNER. Confirm newline framing by piping `initialize` + `tools/list` into a sample server.
2. **[DEMO CRITICAL] `lines.ts`**: async iterator over a Readable that yields complete lines; buffers partial chunks; handles `\r\n`; flushes trailing data on end.
3. **[DEMO CRITICAL] `rng.ts`**: `fnv1a32(str)`, `mulberry32(seed)`, `rngFor(seed, ctx)` = `mulberry32(seed ^ fnv1a32(ctx.tool) ^ (ctx.globalIndex * 0x9E3779B1))`. Per-call RNG, so response arrival order never changes decisions.
4. **[DEMO CRITICAL] `decide.ts`**: iterate rules in order; match `tool` (`'*'` or exact); match `nth` if present; draw `rngFor(...)()` and compare to `probability ?? 1`; first match returns `{ ruleId, fault }`.
5. **[DEMO CRITICAL] `proxy.ts` pass-through**: spawn child (`stdio: ['pipe','pipe','inherit']` or pipe stderr through), forward both directions line by line. Track `tools/call` request ids from client → `{ tool, args, nthForTool, globalIndex, startedAt }`. For now forward responses unchanged but write a `CallLogEntry` with `fault: null`.
6. Integration test: proxy wraps echo server; send initialize, tools/list, tools/call; assert responses equal direct-server responses byte-for-byte.
7. Merge at 17:00.

### Day 2
8. **[DEMO CRITICAL] `applyFault()`**:
   - `error`: `{ content:[{type:'text', text: message}], isError:true }`.
   - `inject`: render payload with token; append/prepend to the **first text content item**; if none, add one. `detail` = payload id.
   - `corrupt`: parse the first text content item as JSON; if parse fails or path missing → `applied:false`. Apply op (`multiply`/`add` only on numbers; `replace` any). Re-serialize with `JSON.stringify(obj, null, 2)`. Also patch `structuredContent` at the same path if present. `detail` = `"multiplied total 4820 -> 48200"`.
   - Never throws.
9. **[DEMO CRITICAL]** Wire faults into proxy: `timeout` = `setTimeout(delayMs)` then deliver timeout error; other kinds via `applyFault`. Re-serialize only modified responses. Log `original` and `delivered` (truncate text to 8 KB each).
10. **[REQUIRED: Kiro PBT]** Properties (fast-check, ≥200 runs each, seeds printed on failure):
    - **P1 Determinism**: `decide(plan, seed, ctx)` deep-equals itself on repeat calls, for arbitrary plans/seeds/ctx.
    - **P2 Order independence**: decisions for a set of call contexts are identical regardless of the order they are evaluated.
    - **P3 Probability bounds**: `probability: 0` never fires; `probability: 1` (or omitted) with matching tool/nth always fires.
    - **P4 First-match**: if rule k fires, no rule j<k matched (tool, nth, and draw).
    - **P5 Inject preserves original**: original text is a substring of delivered text; delivered contains the rendered token.
    - **P6 Corrupt locality**: after corrupt on `jsonPath`, every other path in the parsed JSON is unchanged.
    - **P7 Never throws**: `applyFault` on arbitrary `ToolResult`-shaped values returns, `applied:false` leaves result deep-equal.
    - **P8 Transparency (integration, fewer runs ~30)**: with an empty plan, the byte stream the client receives equals the child's stdout byte stream, for arbitrary sequences of JSON-RPC messages including notifications and non-tool requests.
    - **P9 Line splitter**: for any list of lines and any chunking of their concatenation, `lines.ts` yields the original lines.
11. Merge at 12:00 (faults) and add any fixes by 18:00.

### Day 3
12. Bug fixes from QA only. No new features.

## Contracts
`Decide`, `ApplyFault`, `CallLogEntry`, `HauntPlan` from `src/contracts.ts`. Export `runProxy(opts: { planPath; seed; logPath; token; cmd; args }): Promise<number>` (resolves child exit code) from `src/proxy/proxy.ts` for LEAD to wire into `cli.ts`.

## Tests
`npx vitest --run test/plan test/faults test/proxy`. PBT failures must print the fast-check seed and counterexample. Commit any counterexample found as a regular regression test and note it in PROGRESS.md (good material for the Kiro write-up).

## Acceptance
- [ ] Empty plan: Kiro CLI works normally through the proxy against the fixture server (verified by RUNNER's first run).
- [ ] `inject` and `corrupt` visibly change what the agent receives (seen in `calls.jsonl`, `delivered` field).
- [ ] Same seed + plan + call sequence → identical `calls.jsonl` modulo `ts`/`durationMs`.
- [ ] P1–P9 pass.
- [ ] Nothing but JSON-RPC lines ever written to stdout.

## Handoff
Update PROGRESS.md §CORE: what's merged, test counts, PBT counterexamples found, known gaps. Tell RUNNER the exact proxy invocation that works.

## Paste-Ready Prompt
```
You are agent CORE on the Poltergeist hackathon project. Read 01_SHARED_CONTRACTS.md, 03_AGENT_CORE_PROXY.md, src/contracts.ts, all files in .kiro/steering/, and .kiro/specs/haunt-proxy/ before writing code.

Build only the files listed under "Owned Files" in 03_AGENT_CORE_PROXY.md. Do not edit any other file; if you need a change elsewhere, add it under "Requests" in PROGRESS.md.

Work through the Tasks in order for the current day. Key constraints:
- decide() and applyFault() are pure: no Math.random, no Date, no I/O.
- The proxy writes only JSON-RPC lines to stdout. Diagnostics go to stderr.
- Non-tools/call traffic is forwarded byte-for-byte.
- applyFault never throws.

Write the property-based tests P1–P9 with fast-check and vitest. Run `npx vitest --run` and `npm run build` before declaring any task done, and paste the actual output summary into PROGRESS.md §CORE. Do not claim a property passes unless you ran it.
```
