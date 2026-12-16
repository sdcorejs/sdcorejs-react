---
artifact_id: execution-p03-calendar-model
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-CALENDAR-MODEL

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-CALENDAR-MODEL |
| Tasks | P03-009 and P03-008 |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 988534365fd0729e725f0be6b7a856f409599200 |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Separate original imports from distinct calendar keys. Preserve transformed form values until an accepted change. Show localized dates and let the user inspect the stored dates in the example. Keep outside buttons under the pointer when a custom preview returns.

## Changed files

Calendar component, formatter, field tests and guide, shared chip preview, chip tests and guide, form examples, showcase checks, package consumer, repeatable parity probe and docs, roadmap and comparison ledger.

## Architecture decisions

The registered form follows the original transformed model. The editor always uses provider day keys. Compile display patterns independently. Commit on blur and postpone only the preview swap during an outside press.

## Verification

Isolated Angular 19 and React comparison dropped from 120 discrepancies to zero in 180 import, registration and toggle cases. Two host zones passed 2532 day and render comparisons each. Live parity matched 4aa403a. Type check, touched lint and format, 38 focused tests, both builds, 18 Playwright cases with axe and 57 package entries including SSR and declarations passed. Traces confirmed the first outside click or touch reached the action after the fix.

## Remaining work and known issues

The two renderers shared a date service in the isolated check. Intl names and day formats are platform dependent. This field does not implement every DatePipe expression. Device tests use Chromium emulation.

## Next task

Finish P03-009 month and year navigation, keyboard and bounds, then check integration.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-CALENDAR-MODEL.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
