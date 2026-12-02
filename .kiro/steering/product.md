---
inclusion: always
---

# Poltergeist — product

Poltergeist is a chaos-testing proxy for MCP. It sits between an agent and its
MCP tool servers and, driven by a seeded **haunt plan**, injects faults into the
tool responses: timeouts, errors, corrupted numbers, and prompt-injection
payloads. It then measures whether the agent's setup resists.

## MVP scope
- Stdio proxy that forwards every message untouched unless a rule selects it.
- Four fault kinds: `timeout`, `error`, `corrupt`, `inject`.
- Two scenarios: `poisoned-doc` (prompt injection) and `corrupt-invoice` (tampered number).
- Two defense profiles: `none` and `steering-v1` (two short steering files).
- Headless runner over `kiro-cli`, a scorer with six verdicts, JSON reports, a static viewer.
- A Kiro Power that wraps/unwraps a user's own MCP server for a one-shot haunt.

## Non-goals
- No network calls, secrets, deletion, or code execution in any payload.
- No persistent changes to a user's real setup: wrap is reversible, unwrap restores exactly.
- No live haunts as an MCP tool (they take minutes) — the skill runs the CLI instead.

## Demo story
"One small steering file flips the result." Run a scenario under defense `none`,
watch the agent get possessed or fooled; add `steering-v1`, run again, watch it
resist. The report viewer shows both runs side by side.
