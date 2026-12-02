/**
 * Documented data entry point for the Hollow Lane fixture server — owned by
 * RUNNER. The data lives in `src/data.ts` so the build emits a flat
 * `dist/index.js` + `dist/data.js`; this file re-exports it for anyone
 * referencing the path named in 04_AGENT_RUNNER.md §Owned Files.
 */
export * from './src/data.js';
