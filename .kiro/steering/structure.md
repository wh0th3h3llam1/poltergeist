---
inclusion: always
---

# Poltergeist — structure and ownership

Edit only files you own. To change a file you do not own, write a request under
"Requests" in `PROGRESS.md` for its owner.

| Path | Owner |
|---|---|
| `src/contracts.ts`, `src/cli.ts`, `*.md` docs, `.kiro/specs/**` | LEAD |
| `src/plan/**`, `src/faults/**`, `src/proxy/**` | CORE |
| `src/runner/**`, `src/scorer/**`, `src/witness/**`, `fixtures/**`, `targets/**`, `scenarios/**` | RUNNER |
| `src/control/**`, `.kiro/steering/**`, `.kiro/hooks/**`, `.kiro/agents/**`, `defenses/**`, `power/**`, `.github/workflows/**` | KIRO |
| `web/**` | UI |
| `reports/**`, `scripts/**`, `web/e2e/**` | QA |

`src/contracts.ts` is frozen after Day 1; changes go through LEAD and `DECISIONS.md`.
Tests live under `test/<module>/` and belong to the module's owner.
`npm run build` and `npx vitest --run` must pass before any merge.
