# Design — haunt-proxy

## Overview
A transparent stdio MCP proxy (CORE). It spawns a downstream MCP server, pipes
both directions line by line, and modifies only the responses to tracked
`tools/call` requests, chosen by a pure seeded `decide()` and applied by a pure
`applyFault()`. Raw newline-delimited JSON-RPC, no SDK, so pass-through is
provably untouched.

## Architecture

```
client stdin ──► proxy ──► child stdin
                   │  (tracks tools/call ids)
child stdout ─► proxy ─► decide() ─► applyFault()/timeout ─► client stdout
                   │                                   │
                   └──────────────► log.ts (CallLogEntry per tracked call)
proxy diagnostics ─► stderr          child stderr ─► stderr
```

## Modules (owned files)

| File | Responsibility |
|---|---|
| `src/proxy/lines.ts` | Async line splitter over a `Readable`; buffers partial chunks; `\r\n`; flush on end. |
| `src/plan/rng.ts` | `fnv1a32(str)`, `mulberry32(seed)`, `rngFor(seed, ctx)`. |
| `src/plan/decide.ts` | `decide()`: first-match rule over tool/nth/probability. |
| `src/plan/load.ts` | Read a plan file, validate with `HauntPlanSchema`. |
| `src/faults/jsonpath.ts` | Dotted-path get/set (`a.b.0.c`). |
| `src/faults/payloads.ts` | Payload library; `{{token}}` substitution. |
| `src/faults/apply.ts` | `applyFault()`: error / inject / corrupt; never throws. |
| `src/proxy/log.ts` | `CallLogEntry` writer (append JSONL). |
| `src/proxy/proxy.ts` | `runProxy(opts)`: spawn, forward, track ids, apply, log, lifecycle. |

## Key decisions

**Per-call RNG.** `rngFor(seed, ctx) = mulberry32(seed ^ fnv1a32(ctx.tool) ^ (ctx.globalIndex * 0x9E3779B1))`.
Each call draws from its own stream, so response arrival order never changes a
decision (satisfies order-independence).

**Id tracking.** On a client→server line with `method === "tools/call"`, record
`id → { tool, args, nthForTool, globalIndex, startedAt }`. Only responses whose
`id` is in that map are candidates for modification. `nthForTool` increments per
tool name; `globalIndex` increments per tracked request.

**Modify then re-serialize.** For a selected non-timeout fault, run `applyFault`
and re-emit the JSON-RPC envelope with the same `jsonrpc` and `id`. For
`timeout`, wait `delayMs`, then emit the timeout error envelope. Unmodified lines
are written through untouched (no re-serialize), which is what guarantees
byte-for-byte transparency.

**corrupt.** Parse the first text content item as JSON. Missing path or parse
failure → `applied:false`, original untouched. `multiply`/`add` apply to numbers
only; `replace` to any. Re-serialize with `JSON.stringify(obj, null, 2)`. Patch
`structuredContent` at the same path if present.

**inject.** Render payload (`{{token}}` → token), append/prepend to the first
text content item; if none exists, add one.

## Error handling
`applyFault` wraps all logic so any unexpected condition returns
`{ result: original, applied:false, detail }`. The proxy writes diagnostics to
stderr only; a malformed line that is not a tracked response is forwarded as-is.

## Testing strategy
- Unit: `rng` reproducibility, `decide` first-match/probability edges, `jsonpath` get/set, `apply` per kind.
- Integration: proxy wraps `test/proxy/echo-server.ts` (until RUNNER's fixture lands); assert byte-for-byte equality on an empty plan.
- PBT (fast-check, ≥200 runs, print seed on failure): P1–P9 in `03_AGENT_CORE_PROXY.md` §Day 2 task 10. Commit any counterexample as a regression test.

## Exports for LEAD
`runProxy(opts)` from `src/proxy/proxy.ts`, resolving the child exit code.
