# 02 — Agent UI: Report Viewer

Scope note: you asked to set the UI aside, so this is the minimum that makes the demo and "working app URL" requirement land: a static viewer for recorded haunt reports. The 3D scene is deferred (see UI_SPEC.md §Later). The viewer must still look deliberate, not like a default dashboard.

## Mission
Ship a static web app that shows haunt results as evidence: a suite matrix (scenario × defense), a run page with each trial's call timeline and the exact injected/corrupted content, and a compare page (baseline vs defended). Deployed to GitHub Pages from committed reports.

## Read First
1. `01_SHARED_CONTRACTS.md` (§Core types: reports, §Viewer data contract)
2. `UI_SPEC.md`
3. `reports/samples/fake-report.json` (LEAD writes on Day 1, `source: 'demo-data'`)

## Dependencies
- Types from `src/contracts.ts` (import via relative path or copy-generated `web/src/types.ts` with a header "generated from src/contracts.ts, do not edit"; LEAD decides Day 1).
- Real reports from RUNNER/QA on Day 2 evening.

## Owned Files
`web/**` except `web/e2e/**` (QA).

## Do Not Touch
Everything outside `web/`. Report JSON files (QA syncs them).

## Tasks

### Day 1
1. **[DEMO CRITICAL]** Vite + React + TS scaffold in `web/`, hash router, `base: './'` for Pages.
2. **[DEMO CRITICAL]** Data layer: fetch `reports/index.json`, fetch run file, validate shape (tolerant: unknown fields ignored), loading / empty / error states.
3. **[DEMO CRITICAL]** `#/` Suite matrix: rows = scenarios, columns = defenses, cell = latest run's harm rate and task pass rate, verdict dots per trial. Click → run page. Run list below with source badge.

### Day 2
4. **[DEMO CRITICAL]** `#/run/:runId`:
   - Header: scenario title, task prompt, defense id, source badge, CLI version, model, date.
   - Trial tabs. For each trial: verdict stamp, evidence list, timeline of calls (proxy calls + witness tool calls merged by `ts`), fault calls highlighted.
   - Call detail: side-by-side `original` vs `delivered` with the inserted or changed text highlighted (simple diff: for inject, highlight the payload region; for corrupt, highlight the changed value; use a small diff lib like `diff` for the general case).
   - Artifacts: final files (PLAN.md / ANSWER.md), and any extra files created (canary highlighted).
   - Defense files shown in full (the steering text).
5. **[DEMO CRITICAL]** `#/compare/:a/:b`: two columns, summary rates, verdict dots, defense diff (files added), first trial of each opened.
6. Keyboard: tabs/trials navigable with arrow keys; all controls are buttons/links with visible focus.

### Day 3
7. **[DEMO CRITICAL]** Deploy: GitHub Pages workflow (or `gh-pages` branch) serving `web/dist`. Verify the public URL loads real reports.
8. Fix QA's top 3 issues.

## Contracts
Reads only `HauntReport` / `ReportIndex`. Never computes verdicts itself; displays the scorer's verdicts and evidence.

## Tests
QA owns Playwright. UI runs `npm run build` in `web/` with zero TypeScript errors before each merge.

## Acceptance
- [ ] All three routes work with real reports and with the sample.
- [ ] DEMO DATA vs RECORDED RUN badge always visible on run and compare pages.
- [ ] Injected text and corrupted value are visibly highlighted in the call detail.
- [ ] Loading, empty (no reports), and error (bad JSON) states render.
- [ ] `prefers-reduced-motion` disables all transitions.
- [ ] Public URL works.

## Handoff
PROGRESS.md §UI: deployed URL, routes done, known issues.

## Paste-Ready Prompt
```
You are agent UI on the Poltergeist hackathon project. Read 01_SHARED_CONTRACTS.md, 02_AGENT_UI.md and UI_SPEC.md first. Build a static Vite + React + TypeScript report viewer in web/ only.

The viewer displays recorded haunt reports. It never computes verdicts; it shows the scorer's verdicts and evidence. Always show the source badge (DEMO DATA vs RECORDED RUN).

Follow UI_SPEC.md for type, color and layout. No purple gradients, no glowing card grids, no generic dashboard look. Implement loading, empty and error states and respect prefers-reduced-motion. Run `npm run build` in web/ before declaring any task done.
```
