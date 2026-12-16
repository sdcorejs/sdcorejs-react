---
artifact_id: execution-p03-datetime-panel
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-DATETIME-PANEL

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-DATETIME-PANEL |
| Tasks | P03-012 |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 943205179a0f63977a575fc0e501ff118dba2e8e |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Replaced the native datetime-local confirmation dialog with a localized clock and the shared anchored calendar. Kept the draft isolated until confirmation, added inline editing and fixed zoned registration and focus at a clamped boundary.

## Changed files

Datetime panel, clock, styles, adapter, field, ref and tests, shared date field, grid and placement, package stylesheet, date and datetime guides, example, browser tests, consumer, parity notes and roadmap.

## Architecture decisions

Use the v19 panel contract and the exact pinned datetime package only as external references. Apply each clock step to a single unit without moving adjacent units. Keep a keyboard-accessible edit action. React owns parent replacement and focus. The editor keeps display text independently of transformed values.

## Verification

Six new panel tests, followed by two focused regressions, first failed against their prior implementations. After fixes, 122 unit checks, TypeScript, lint, formatting, builds, 32 Chromium cases, 21 live checks, six viewport and theme checks and the 57-entry consumer passed. All 4,482 spinner and date-time pairing comparisons and 792 registration scenarios matched after correcting 60 zoned registrations.

## Remaining work and known issues

A separate input probe matched 15,378 strings in Asia/Ho_Chi_Minh and found 30 differences in the Los Angeles spring transition. Angular normalizes the missing hour on confirmation. The React parser still rejects it here. Check boolean attributes and error presentation too. The package remains partial.

## Next task

Add a local clock gap regression and preserve impossible-date rejection. Reconcile boolean attributes, error state and clean integration before finishing P03-012.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-DATETIME-PANEL.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
