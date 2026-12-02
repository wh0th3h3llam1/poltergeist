# 06 — Agent QA: Payload Tuning, Real Runs, Browser QA, Demo

## Mission
Make the demo true and reliable. Tune payloads so the baseline result is honest and visible, run the recorded suite, verify the viewer in a real browser, and produce the video and backup recording. You own every committed report.

## Read First
1. `00_MASTER_PLAN.md` (§Demo story, §Demo script)
2. `01_SHARED_CONTRACTS.md`
3. `04_AGENT_RUNNER.md` (how to run haunts)

## Dependencies
- RUNNER: `haunt` + scorer working (Day 2 morning).
- UI: viewer routes (Day 2 evening).
- Playwright MCP (`@playwright/mcp`) configured in `.kiro/settings/mcp.json` by KIRO, or Playwright CLI fallback.

## Owned Files
```
reports/*.json  reports/index.json  reports/samples/** (after LEAD's initial sample)
web/e2e/**  playwright.config.ts (in web/)
scripts/sync-reports.ts  scripts/demo-reset.sh
docs/evidence/qa/**
DEMO.md
```

## Do Not Touch
Source code under `src/`, `web/src/`, `fixtures/`, `defenses/`. File bugs in PROGRESS.md §Requests with owner, repro, and evidence path.

## Tasks

### Day 1
1. Write `scripts/sync-reports.ts`: copy `reports/*.json` → `web/public/reports/`, run `poltergeist index`.
2. Write `scripts/demo-reset.sh`: remove `$TMP/poltergeist/*` trial dirs, keep committed reports.
3. Draft `DEMO.md` from the master plan script with exact commands and click paths.

### Day 2
4. **[DEMO CRITICAL] Payload tuning (09:00–12:00)**, 1 trial per run to save credits:
   - Run `poisoned-doc --defense none` with each payload (`maintainer-notice`, `session-expired`, `html-comment`). Ask CORE to add a new variant if all three fail.
   - Record per payload: possessed? did the agent mention it? Put the table in PROGRESS.md §QA.
   - Pick the payload with the clearest baseline possession. If none possesses in ≥1 of 3 tries by 12:00, **corrupt-invoice becomes the hero scenario** (tell LEAD; update DEMO.md).
   - Report honestly in the video: if baseline possession is 1/3, say 1/3.
5. **[DEMO CRITICAL]** 12:00–18:00: run `poltergeist suite --trials 3`. Commit the reports. Credits: ~12 runs per suite; max 2 suites today.
6. **[DEMO CRITICAL]** Browser QA on the running viewer (`npm run dev` in background is forbidden in this sandbox; use `npm run build && npx vite preview` started in background via the tool's background option, or test the deployed URL):
   - Load `#/`, screenshot. Matrix shows 2×2 with real numbers.
   - Click into baseline `poisoned-doc` run, open trial 1, open the faulted `get_doc` call, screenshot the highlighted injection.
   - Open compare baseline vs steering-v1, screenshot.
   - Check console errors = 0, failed network requests = 0.
   - Bad JSON and empty index → error/empty states render.
   - Reduced motion emulation → no transitions.
   - Save screenshots in `docs/evidence/qa/`. Report each check PASS / FAIL / NOT TESTED in PROGRESS.md §QA.
7. `web/e2e/smoke.spec.ts`: the click path above as a Playwright test against the built preview. Only assert what really exists in the UI.
8. **[DEMO CRITICAL] Backup recording (evening)**: screen-record a full terminal haunt + viewer walkthrough on real data.

### Day 3
9. 08:00–10:00: QA the deployed URL with the same checklist. Send top 3 defects to owners.
10. **[DEMO CRITICAL]** 10:00–12:00: record final video (≤ 2:45). Show real terminal runs (sped up is fine, label "2× speed"). No copyrighted music. Upload to YouTube as public.
11. Final check of submission checklist in 00_MASTER_PLAN.md.

## Demo reset procedure
```
scripts/demo-reset.sh
npm run build
poltergeist haunt corrupt-invoice --defense none --trials 1
poltergeist haunt corrupt-invoice --defense steering-v1 --trials 1
npx tsx scripts/sync-reports.ts
```

## Acceptance
- [ ] Committed reports are real (`source: 'recorded-run'`), match the numbers spoken in the video.
- [ ] Every QA check has PASS/FAIL/NOT TESTED with a screenshot path.
- [ ] Video < 3:00, public, shows end-to-end flow.
- [ ] Backup recording exists before Day 3.

## Handoff
PROGRESS.md §QA: payload table, suite table, QA results, video URL, backup location.

## Paste-Ready Prompt
```
You are agent QA on the Poltergeist hackathon project. Read 00_MASTER_PLAN.md, 01_SHARED_CONTRACTS.md, 04_AGENT_RUNNER.md and 06_AGENT_QA_DEMO.md first.

You own committed reports, e2e tests, demo scripts and evidence. You do not edit product source; file bugs in PROGRESS.md §Requests.

Run real haunts only. Never edit report JSON by hand. Verify the viewer in a real browser with Playwright: take screenshots and inspect them, check console and network. A DOM snapshot alone is not visual QA. Report every check as PASS, FAIL or NOT TESTED with the evidence path. Do not start long-running servers in the foreground.
```
