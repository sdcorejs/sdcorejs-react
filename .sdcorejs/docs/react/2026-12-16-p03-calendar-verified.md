---
artifact_id: execution-p03-calendar-verified
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-CALENDAR-VERIFIED

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-CALENDAR-VERIFIED |
| Tasks | P03-009 |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 2a433caea6aceddaf198eb7541b26e1cc887d826 |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Verify SdChipCalendar at Angular 4aa403a following review of every declared input, both change events, date conversions, error state, preview, filter and navigation behavior. All five symbols of this package are reviewed. The four type aliases retain their separate unchanged baselines.

## Changed files

Angular parity table, manifest, differences, master plan, forms phase, execution record and checkpoint.

## Architecture decisions

Keep native buttons and the readonly calendar combobox. Preserve normalized editor days independently of the form registry. Document display and warning differences. No release or deployment.

## Verification

Clean extraction matched all 559 blobs from 2a433ca. Fresh npm ci and npm run verify passed 500 tests in 70 files, both builds, type/lint/format, 57 consumer entries, SSR, declarations, offline parity and 96 Playwright cases. GitHub Actions 49695766981 succeeded. Live inventory matched and 43 tests passed after the status change. Separate checks passed on React 19.0.0 and 19.3.1, 188 route and theme checks, and three chips with a 40px field height at 420px in five languages. npm audit reported no vulnerabilities. See P03-CALENDAR-MODEL and P03-CALENDAR-PERIOD for the reference comparisons.

## Remaining work and known issues

Native Chromium with mobile emulation does not cover other engines or physical devices. Intl is a day formatter, with no promise to cover Angular week, zone and era expressions. No release approval is implied.

## Next task

P03-010. Share the calendar panel, header and keyboard navigation with SdDate, enforce the day filter before selection and restore focus after one committed day.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-CALENDAR-VERIFIED.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
