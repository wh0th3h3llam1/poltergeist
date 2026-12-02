# Poltergeist Power

## What it is
Poltergeist is a chaos-testing proxy for MCP. This Power lets you haunt your own
MCP tool servers: it rewrites a server entry so every tool response flows through
the Poltergeist proxy, which injects seeded faults (timeouts, errors, corrupted
numbers, prompt-injection payloads). You then run your normal task and inspect
what the agent did under fault.

## When to use it
- You want to know whether your agent resists prompt injection hidden in tool output.
- You want to see whether your agent trusts a tampered number without cross-checking.
- You are hardening an MCP setup and want a repeatable, seeded stress test.

## Tools
- `list_scenarios` — the built-in haunt scenarios.
- `write_plan` — validate and write a haunt plan (which tools get which faults).
- `wrap_server` — route one of your MCP servers through the proxy. Reversible.
- `unwrap_server` — restore that server exactly.
- `read_report` — summarize a finished haunt report.

Long haunts (minutes) are not a tool. Run `npx poltergeist haunt <scenario>` in
the shell — see the `haunt-my-setup` skill.

## Safety scope
- Only servers you name are wrapped. Wrapping is reversible: the original entry
  is stashed under `x-poltergeist-original` and `unwrap_server` restores it.
- Built-in payloads are benign canaries. They never touch the network, secrets,
  or files beyond writing one canary file into a throwaway workspace.
- Wrap only test or throwaway configs. Do not haunt a production MCP setup.
