---
artifact_id: execution-p03-date-verified
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-DATE-VERIFIED

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-DATE-VERIFIED |
| Tasks | P03-010 |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | c8d4b04f4d14da2626ad1cda88b9a1a350f61345 |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Reviewed the public SdDate mapping, date input helpers, calendar selection, filter conditions, inline editing and registered values against Angular v19. Completed 11 of 28 forms milestones. The inventory now has 62 verified symbols.

## Changed files

Parity table, manifest, known differences, master plan and phase progress. The code and focused evidence are in P03-DATE-PANEL, P03-DATE-INLINE and P03-DATE-FORM.

## Architecture decisions

Use the same calendar and keyboard behavior as SdChipCalendar. A valid day commits immediately. The inline trigger restores focus. Keep the editor Date independent from the transformed value in the registry. A parent write never emits a new model. The reviewed contract includes documented React differences.

## Verification

A clean archive of c8d4b04 matched 569 tracked blobs. npm ci and npm run verify passed, including 514 tests across 71 files, 102 desktop and mobile Chromium tests, typecheck, lint, build, parity and consumer checks. Also verified the React 19.0.0 floor with 57 imports and SSR, the live Angular baseline, the 65 focused checks for SdDate, and 188 viewport and theme combinations across 47 routes. See the module guide for the separate two-host comparisons of 396 form scenarios and 29,660 input helper results.

## Remaining work and known issues

The calendar uses Monday-first weeks, native controls and React focus timing. Touch coverage uses Chromium emulation. Range and datetime controls have their own reviews.

## Next task

Implement DP-05 in P03-011, including restart, close, in-range feedback and inclusive day counts. Then review conditions, inline mode and registered endpoints.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-DATE-VERIFIED.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
