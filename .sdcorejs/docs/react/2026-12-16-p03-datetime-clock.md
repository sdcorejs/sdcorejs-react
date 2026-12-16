---
artifact_id: execution-p03-datetime-clock
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-DATETIME-CLOCK

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-DATETIME-CLOCK |
| Tasks | P03-012, P03-010 |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 9d1db0f2071a5f4b53a4cb82a3d7d803fafd797a |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Validate a civil day and clock units before applying local wall time. Confirming an hour inside the Los Angeles spring gap advances it by one hour. Reused field flags for date and datetime, including bare and false attributes and an accessible hidden error indicator.

## Changed files

Datetime adapter, component, props, guide and tests, shared field and date props, tests and guide, Playwright Los Angeles context, external consumer types, parity and progress.

## Architecture decisions

Use the verified date parser before applying the local clock. The host normalizes a skipped hour only after checking hours, minutes and seconds individually. Zone conversion still occurs at the model boundary. The named form entry remains independent from display text. Share boolean flag conversion and retain a readable description for hidden errors.

## Verification

All three new tests failed before the fix. A Los Angeles host passed 89 date and datetime tests. The scope passed typecheck, lint, formatting, 125 tests, production build, 34 Chromium cases, 57 import SSR and type checks, 23 live datetime and 66 live date checks. All 30,756 input comparisons and 4,482 clock and calendar comparisons matched across two host time zones.

## Remaining work and known issues

The native Date carrier applies host clock transitions. These examples do not cover every historical zone or browser engine. Complete clean integration before changing the package status.

## Next task

Verify P03-012 in the complete workspace. P03-013 and P03-014 are already complete. Resume P03-015 at SdInput after the datetime review.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-DATETIME-CLOCK.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
