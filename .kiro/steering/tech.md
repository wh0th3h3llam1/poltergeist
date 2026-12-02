---
inclusion: always
---

# Poltergeist — tech

## Stack (pinned)
- Node 20+ (LTS), TypeScript, ESM, `module: NodeNext`.
- CLI: `commander` ^12.
- Schemas: `zod` ^3 — validate plans, scenarios, reports at every trust boundary.
- Tests: `vitest` ^2 + `fast-check` ^3 (property-based tests are a judged feature).
- MCP: `@modelcontextprotocol/sdk` 1.12.1 (fixture and control servers).
- Proxy: raw newline-delimited JSON-RPC over stdio, no SDK, for transparent pass-through.
- Build: `tsc` to `dist/`, no bundler.

## Commands
- Build: `npm run build` (on Windows use `npm.cmd run build`).
- Test: `npx vitest --run` — always `--run`, never watch mode.
- Run one control-module suite: `npx vitest --run test/control`.

## Rules
- ESM imports use the `.js` extension in source (`NodeNext`).
- Never commit build output as source; `dist/` is generated.
- `src/contracts.ts` is the single source of truth; do not edit it outside LEAD.
