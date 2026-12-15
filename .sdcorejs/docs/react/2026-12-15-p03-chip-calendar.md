---
artifact_id: execution-p03-chip-calendar
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-CHIP-CALENDAR

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-CHIP-CALENDAR |
| Tasks | P03-009 and P03-004 |
| Date | 2026-12-15 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | e5919f32ca6f99be77f754f4e3356985cf79c39e |
| Angular inventory | 81176b46ae4ce4642163adc8b62b9a67483c4be8 |

## Completed work

Added multiple dates, keyboard navigation and a bounded exception picker in the training form. P03-004 now covers single and series payloads, transitions, validation and reset. P03 has 6 completed tasks of 28.

## Changed files

Forms calendar chips, modal focus API, styles and entry points, editor showcase, booking example, browser tests, packed consumer, reference comparison, guides, parity and roadmap.

## Architecture decisions

Represent a chosen day by its calendar key in the configured zone. Preserve insertion order for the wire format, sort a copy for display and serialize each midnight separately. Restore initial focus after the dialog establishes its focus trap, including with motion disabled.

## Verification

Compared four declaration aliases and 1266 day-list cases per host zone with the pinned v19 reference. Passed 90 targeted cases in Los Angeles, 372 tests with coverage, 10 targeted Chromium cases with axe and payload checks, types, lint, formatting, both builds, SSR and strict declarations for React 19.0.0 and 19.3.1, live parity and npm audits. The archive has 55 import paths including CSS. Previous chip push passed GitHub run 49488678346.

## Remaining work and known issues

P03-009 remains partial for overlay and full interaction comparison. The public type aliases have verified baselines. The calendar has Monday-first weeks and no separate year panel. See the component guide. Current inventory has 36 verified symbols, 226 partial, 1190 planned and 10 Angular-specific.

## Next task

P03-021 scan input controls and hardware-independent scan queue tests, then P03-013 directive equivalents.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-CHIP-CALENDAR.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
