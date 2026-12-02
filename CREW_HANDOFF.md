# Kiro Crew Handoff — Poltergeist

## How to use this folder
1. Put every file in this folder at the root of your new local repo `poltergeist/`.
2. Open the repo in Kiro Crew.
3. Paste the **Lead prompt** below into the lead session.
4. When LEAD finishes the Day 1 scaffold (contracts, cli stubs, specs), start one Crew agent per file and paste the **Paste-Ready Prompt** at the bottom of each:
   - `03_AGENT_CORE_PROXY.md` → CORE
   - `04_AGENT_RUNNER.md` → RUNNER (must run on a machine where `kiro-cli login` is done)
   - `05_AGENT_KIRO_SPONSOR.md` → KIRO (start this one first; steering is due by 10:30)
   - `02_AGENT_UI.md` → UI
   - `06_AGENT_QA_DEMO.md` → QA (same machine as RUNNER)
5. Solo or 2 people: run RUNNER+QA as one agent and KIRO+UI as one agent.

## Read order for every agent
`00_MASTER_PLAN.md` → `01_SHARED_CONTRACTS.md` → own agent file → `PROGRESS.md` (RESUME HERE).

## Before starting
- `kiro-cli login` then `kiro-cli whoami` on the RUNNER machine. No API key needed.
- Check credit balance. The full suite is 12 Kiro sessions.
- Do not add `.kiro/` to `.gitignore`.

## Lead prompt
```
You are LEAD on the Poltergeist hackathon project (Kiroween 2026, Frankenstein category, 3 days to deadline). Read 00_MASTER_PLAN.md, 01_SHARED_CONTRACTS.md, DECISIONS.md and PROGRESS.md first.

Do the "LEAD tasks, Day 1" in 00_MASTER_PLAN.md: scaffold the repo (MIT license, package.json, tsconfig, .gitignore without .kiro), write src/contracts.ts with zod schemas exactly as in 01_SHARED_CONTRACTS.md, write src/cli.ts commander stubs, write reports/samples/fake-report.json with source "demo-data", and create the two specs haunt-proxy and haunt-runner in spec mode using the seed prompts given.

Then coordinate the Crew agents: each owns only the files listed in its agent file. Merge at the merge points in 01_SHARED_CONTRACTS.md after `npm run build` and `npx vitest --run` pass. Keep PROGRESS.md "RESUME HERE" current. Record which Kiro surface ran each agent. Never mark anything VERIFIED without real evidence.
```
