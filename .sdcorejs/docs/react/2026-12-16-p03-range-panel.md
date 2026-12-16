---
artifact_id: execution-p03-range-panel
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-RANGE-PANEL

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-RANGE-PANEL |
| Tasks | P03-011 |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 71597dd861cc626a4cd027c3d55110e718b18a1e |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Shared the date panel with SdDateRange. The first day writes a pending start, an earlier day restarts, and the second day completes the range. Reopening shows the selected days, inclusive count and localized summary.

## Changed files

Range component, tests, styles and guide, shared calendar positioning, single date migration notes, showcase, browser tests, strict external consumer, parity manifest, adapter scope and roadmap.

## Architecture decisions

The calendar closes on a valid end. Escape preserves the start and emits the current value. Outside actions retain focus. The controlled owner receives one pair per changed click, avoiding a transient pair with an old end. The text inputs still commit on Enter and blur.

## Verification

Four new tests first failed on the old modal. TypeScript, scoped ESLint, formatting, 106 unit tests, production build, 30 Chromium cases and the 57-entry SSR and type consumer passed. Live parity ran ten range tests. A separate TestBed comparison across two host zones matched 1296 state snapshots with 144 extra intermediate Angular emissions documented separately.

## Remaining work and known issues

Operators, inline and floating labels and editor ref parity are under review. Touch tests use emulation. The controlled owner must apply the first new endpoint immediately.

## Next task

Continue P03-011 with conditions, form values and the inline range editor.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-RANGE-PANEL.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
