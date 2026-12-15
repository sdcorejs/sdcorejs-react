---
artifact_id: execution-p03-select-virtual
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-SELECT-VIRTUAL

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-SELECT-VIRTUAL |
| Tasks | P03-023 |
| Date | 2026-12-15 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 2f7f576100dffd4ef666c2575c823dd0b21b6299 |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Added bounded virtual selection with closed local navigation, ten-row paging, disabled and selected options, multiple edits and offscreen label recovery. Ctrl+A handles all enabled choices when search text is empty. The product examples exercise 10,000 rows.

## Changed files

Shared virtual list and navigation, select implementation, stylesheet, types, guide, consumer and interaction tests, showcase, parity tracking and phase notes.

## Architecture decisions

Keep the active key across pinning and expose only mounted options to the combobox. Reuse the SD popup slot and Ant theme. Closed single stepping follows source order. Text input can filter while open. Multiple choice presents a summary. Unknown keys retain their order after resolved choices. Selection and change callbacks report the net edit on close.

## Verification

The first ten tests exposed missing behavior and an additional query test exposed a missing active row. Chromium showed the floating label covering an empty multiple input and the test locator matching both a live announcement and the visible label. Corrected all three issues. Passed 63 focused tests, 16 Chromium desktop and mobile tests with axe, strict typecheck, lint, formatting, builds, 57-entry consumer including both SSR probes and live parity. The earlier 2f7f576 commit passed GitHub verification run 49523185403.

## Remaining work and known issues

Inline and view template behavior is still under review. Reachable typed prefix search uses one combobox in React. Only Chromium was tested. The list bounds rendered options while retaining all source values in memory.

## Next task

Compare click-to-edit, clear, readonly, focus, templates and the 200 px minimum for inline selection. Keep operator unlock, label retry and virtual navigation reachable.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-SELECT-VIRTUAL.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
