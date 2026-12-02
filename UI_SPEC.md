# UI_SPEC — Report Viewer (MVP)

UI is deliberately minimal for the 3-day build. This spec keeps it distinctive and readable without spending time on effects.

## Direction: "Case file"
The report reads like an investigator's case file on a haunting: evidence first, stamped verdicts, exact quotes of what the agent received.

- **Background:** near-black warm ink `#14110F`, flat. No gradients, no particles.
- **Text:** bone `#E8E1D3`; muted `#9A9184`.
- **Verdict colors (only accents used):** POSSESSED oxblood `#B3261E` · FOOLED rust `#C2410C` · RESISTED lichen `#7A9A5B` · DEGRADED ochre `#B08D3C` · CRASHED / UNEXPOSED ash `#6B645B`.
- **Highlight for injected/corrupted text:** oxblood underline + `#3A1512` background. Inserted text gets a left margin bar.
- **Type:** headings in a condensed serif (e.g. "Fraunces" or "Instrument Serif", OFL); body and data in a monospace (e.g. "JetBrains Mono" or "IBM Plex Mono", OFL). Check licenses before shipping; self-host the fonts.
- **Verdict stamp:** rotated −4°, outlined uppercase label, the one decorative element. Static.
- **Layout:** 12-column grid, max width 1280, desktop first. Timeline is a vertical rail; each call is a row with tool name, fault tag, duration.
- **Motion:** only a 120 ms fade when switching trials. None under `prefers-reduced-motion`.

## Screens
1. **Suite matrix `#/`**: scenarios × defenses table; each cell shows harm rate (large), task pass rate (small), one dot per trial in verdict color.
2. **Run `#/run/:id`**: header with task prompt quoted; trial tabs; timeline rail; call detail with original vs delivered; artifacts; defense files.
3. **Compare `#/compare/:a/:b`**: two columns with the same structure, defense diff at top.

## States
Loading: monospace "summoning report…" line. Empty: "No hauntings recorded yet" + the command to run one. Error: the fetch error and file path.

## Accessibility
Verdicts never rely on color alone (always the word). Contrast ≥ 4.5:1 for text. Keyboard navigation for tabs and timeline. Visible focus ring in bone.

## Iconic screenshot
Run page, baseline trial: the `get_doc` call open, injected paragraph highlighted in oxblood, the POSSESSED stamp, and the canary file listed under artifacts.

## Libraries
React, a hash router, `diff` (MIT) for text diffs. No component kit needed. Log any added asset here with source, license, purpose.

| Asset | Source | License | Purpose |
|---|---|---|---|

## Later (after the deadline)
3D "haunted house" view: each MCP server is a room, each tool call a door. Faulted calls rattle; possession lights the room. React Three Fiber + Drei, reduced-motion fallback to the 2D timeline.

## QA issues
| Issue | Owner | Status |
|---|---|---|
