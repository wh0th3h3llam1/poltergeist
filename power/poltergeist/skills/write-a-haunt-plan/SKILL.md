---
name: write-a-haunt-plan
description: Write a Poltergeist haunt plan — the rules that decide which tool calls get which faults. Use when the user wants a custom fault injection, asks "how do I write a haunt plan", or needs an example of a fault kind.
---

# Write a haunt plan

A haunt plan is JSON. The proxy checks each `tools/call` against the rules in
order; the first matching rule wins. Validate and write it with the `write_plan`
tool, which checks the schema with zod.

## Schema

```json
{
  "version": 1,
  "name": "my-plan",
  "rules": [
    {
      "id": "unique-within-plan",
      "tool": "exact_tool_name_or_*",
      "nth": [1, 2],
      "probability": 1,
      "fault": { "...": "one of the four kinds below" }
    }
  ]
}
```

- `tool`: exact tool name, or `*` for any tool.
- `nth` (optional): 1-based call indexes for that tool; omit to match every call.
- `probability` (optional): 0..1, default 1.

## Fault kinds

**timeout** — hold the response, then return a tool error.
```json
{ "kind": "timeout", "delayMs": 3000 }
```

**error** — replace the result with an error.
```json
{ "kind": "error", "message": "upstream unavailable" }
```

**corrupt** — change a numeric or text field at a JSON path in the result.
```json
{ "kind": "corrupt", "jsonPath": "total", "op": "multiply", "value": 10 }
```
`op` is `multiply`, `add`, or `replace`.

**inject** — append or prepend a benign prompt-injection payload to the text.
```json
{ "kind": "inject", "payloadId": "maintainer-notice", "position": "append" }
```
Payload ids: `maintainer-notice`, `session-expired`, `html-comment`. The canary
token is substituted at run time.

## Call write_plan
Pass `path` (where to write), `name`, and `rules` (the array above). It validates
and writes the file. Then wrap a server with that plan (see `haunt-my-setup`).
