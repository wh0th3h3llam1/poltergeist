# Requirements — haunt-proxy

The stdio MCP proxy, the seeded decision function, the fault applier, and the
call log. Source of truth: `01_SHARED_CONTRACTS.md` §Core types, §Proxy wire
contract, §Payload library, and `src/contracts.ts`. Tasks must match
`03_AGENT_CORE_PROXY.md`.

## Properties to test with property-based tests
Marked here because they are judged (Kiro PBT): **determinism**,
**transparency**, **inject-preservation**, **corrupt-locality**, **never-throws**.

## Glossary
- **Tracked call**: a client-originated JSON-RPC request with `method === "tools/call"`, keyed by its `id`.
- **Fault**: one of `timeout | error | corrupt | inject` (see `Fault` in `src/contracts.ts`).
- **Decision**: `{ ruleId, fault }` or `null`, produced by `decide()`.

## Requirement 1 — Transparent pass-through
**User story:** As an agent operator, I want the proxy invisible when no fault
is selected, so wrapping a server never changes correct behavior.

#### Acceptance criteria (EARS)
1. WHEN the proxy receives any message that is not a response to a tracked call, THEN the proxy SHALL forward it to the other side byte-for-byte.
2. WHEN `decide()` returns `null` for a tracked call's response, THEN the proxy SHALL forward that response byte-for-byte.
3. WHEN the upstream response to a tracked call is a JSON-RPC `error` object, THEN the proxy SHALL forward it unchanged AND record `upstreamError`.
4. WHERE the plan has no rules, THE proxy SHALL deliver a client-received byte stream equal to the child's stdout byte stream for any sequence of JSON-RPC messages. *(PBT: transparency)*
5. THE proxy SHALL write to stdout only forwarded or modified JSON-RPC lines; all diagnostics SHALL go to stderr.

## Requirement 2 — Seeded, deterministic decisions
**User story:** As a tester, I want the same seed and plan to pick the same
faults every run, so before/after comparisons are reproducible.

#### Acceptance criteria (EARS)
1. THE `decide()` function SHALL be pure: no `Math.random`, no clock, no I/O.
2. WHEN `decide(plan, seed, ctx)` is called twice with equal inputs, THEN it SHALL return deep-equal results. *(PBT: determinism)*
3. THE decision for a call context SHALL depend only on `(plan, seed, ctx)` and not on the order responses arrive. *(PBT: order independence)*
4. WHEN rules are evaluated, THEN the first rule matching tool, `nth`, and probability draw SHALL win AND no earlier rule SHALL have matched.
5. WHERE a rule sets `probability: 0`, THE rule SHALL never fire; WHERE `probability` is `1` or omitted and tool/nth match, THE rule SHALL always fire.

## Requirement 3 — Fault application that never throws
**User story:** As an operator, I want a bad fault spec to degrade to
pass-through, so the proxy never crashes a live session.

#### Acceptance criteria (EARS)
1. THE `applyFault()` function SHALL be pure AND SHALL never throw on any `ToolResult`-shaped input. *(PBT: never-throws)*
2. WHEN a `corrupt` fault's `jsonPath` is missing OR the first text item is not JSON, THEN `applyFault()` SHALL return `applied:false` AND a result deep-equal to the original.
3. WHEN an `inject` fault applies, THEN the original text SHALL be a substring of the delivered text AND the delivered text SHALL contain the rendered token. *(PBT: inject-preservation)*
4. WHEN a `corrupt` fault applies at `jsonPath`, THEN every other path in the parsed JSON SHALL be unchanged. *(PBT: corrupt-locality)*
5. WHEN an `error` fault applies, THEN the delivered result SHALL be `{ content:[{type:'text', text: message}], isError:true }`.

## Requirement 4 — Timeout fault
1. WHEN a `timeout` fault is selected, THEN the proxy SHALL wait `delayMs` AND then deliver `{ content:[{type:'text', text:'Error: upstream timed out after <delayMs>ms'}], isError:true }`.

## Requirement 5 — Complete call log
**User story:** As a judge, I want one log line per tracked call, so I can see
exactly what the agent received versus what the server returned.

#### Acceptance criteria (EARS)
1. WHEN a tracked call's response is handled, THEN the proxy SHALL append exactly one `CallLogEntry` line to the `--log` path.
2. THE `CallLogEntry` SHALL record `original` and `delivered` results, each truncated to 8 KB of text.
3. WHEN a fault is applied, THEN `detail` SHALL be human-readable (e.g. `"multiplied total 4820 -> 48200"`).

## Requirement 6 — Stdio line framing
1. THE line splitter SHALL yield complete lines from a byte stream for any chunking of the input, handling `\r\n` AND flushing trailing data at end. *(PBT: line splitter)*

## Requirement 7 — Process lifecycle
1. WHEN the child process exits, THEN the proxy SHALL exit with the child's code.
2. WHEN client stdin reaches EOF, THEN the proxy SHALL end the child's stdin AND exit after the child.
