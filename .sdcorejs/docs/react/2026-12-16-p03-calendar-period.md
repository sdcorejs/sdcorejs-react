---
artifact_id: execution-p03-calendar-period
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-CALENDAR-PERIOD

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-CALENDAR-PERIOD |
| Tasks | P03-009 |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 013fbdc2bf093316ddbed123dbedac7ad14052ae |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Switch between days, groups of 24 years and months. Navigate within inclusive bounds, skip unavailable choices and keep keyboard focus visible in a short anchored dialog. Expose visibleDays, hasRemovable, isRemovable and dateClass.

## Changed files

Calendar private period helpers, grid, panel, field, public ref, styles, guide, unit and browser specs, consumer checks, Vietnamese showcase and roadmap and parity entries.

## Architecture decisions

Keep the active date and view separate from the chosen day list. Use local day digits. The final day is the only selection that writes. Determine availability with the same bounds, predicates and count as the day cell.

## Verification

TypeScript, ESLint with zero warnings, Prettier, 42 unit checks, 22 browser cases with axe, both builds and 57 consumer entries including SSR and declarations passed. Material 19.2.19 and the React period functions agreed on 3000 keyboard destinations. The form comparison passed 180 cases. Day comparisons passed 5064 checks across two host zones.

## Remaining work and known issues

The isolated reference uses the Material native adapter. React supports one additional Shift shortcut for year jumps in the day panel. Intl display punctuation and the field warning policy differ. Full integration review is pending.

## Next task

Run clean integration checks and make the P03-009 review decision before starting P03-010.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-CALENDAR-PERIOD.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
