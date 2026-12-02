# Tasks — haunt-proxy

Owner: CORE. Order follows `03_AGENT_CORE_PROXY.md`. Run
`npx vitest --run test/plan test/faults test/proxy` and `npm run build` before
marking a task done. Do not touch files outside §Owned Files.

- [ ] 1. Spike S5 — pin `@modelcontextprotocol/sdk`, confirm newline framing
  - Pipe `initialize` + `tools/list` into a sample server; confirm one JSON-RPC message per line.
  - Record the pinned version in `PROGRESS.md` §CORE.
  - _Requirements: 1.4, 6.1_

- [ ] 2. Line splitter `src/proxy/lines.ts`
  - Async iterator over a `Readable`; buffer partial chunks; handle `\r\n`; flush trailing data on end.
  - _Requirements: 6.1_

- [ ] 3. Seeded RNG `src/plan/rng.ts`
  - `fnv1a32(str)`, `mulberry32(seed)`, `rngFor(seed, ctx)` per the design.
  - _Requirements: 2.1, 2.2, 2.3_

- [ ] 4. Decision `src/plan/decide.ts` + plan loader `src/plan/load.ts`
  - Iterate rules in order; match `tool` (`*`/exact), `nth`, probability draw; first match wins.
  - `load.ts` validates with `HauntPlanSchema`.
  - _Requirements: 2.4, 2.5_

- [ ] 5. Proxy pass-through `src/proxy/proxy.ts` + `src/proxy/log.ts`
  - Spawn child; forward both directions line by line; track `tools/call` request ids.
  - Forward responses unchanged for now; write a `CallLogEntry` with `fault:null`.
  - _Requirements: 1.1, 1.2, 1.5, 5.1, 7.1, 7.2_

- [ ] 6. Integration test: transparent pass-through
  - Proxy wraps `test/proxy/echo-server.ts`; send initialize, tools/list, tools/call; assert byte-for-byte equality vs direct server.
  - _Requirements: 1.4_

- [ ] 7. Fault applier `src/faults/apply.ts` + `jsonpath.ts` + `payloads.ts`
  - `error`, `inject`, `corrupt` exactly per design; never throws.
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

- [ ] 8. Wire faults into the proxy
  - `timeout` = wait `delayMs` then deliver the timeout error; other kinds via `applyFault`.
  - Re-serialize only modified responses; log `original` + `delivered` (truncate text 8 KB); human-readable `detail`.
  - Forward upstream JSON-RPC errors unchanged, record `upstreamError`.
  - _Requirements: 1.3, 4.1, 5.2, 5.3_

- [ ] 9. Property-based tests P1–P9 (fast-check, ≥200 runs, print seed on failure)
  - P1 determinism, P2 order independence, P3 probability bounds, P4 first-match, P5 inject preserves original, P6 corrupt locality, P7 never throws, P8 transparency (~30 runs), P9 line splitter.
  - Commit any counterexample as a regression test; note it in `PROGRESS.md` §CORE.
  - _Requirements: 1.4, 2.2, 2.3, 2.5, 3.1, 3.3, 3.4, 6.1_

- [ ] 10. Handoff
  - Update `PROGRESS.md` §CORE: merged files, test counts, PBT counterexamples, the exact working proxy invocation for RUNNER.
  - _Requirements: all_
