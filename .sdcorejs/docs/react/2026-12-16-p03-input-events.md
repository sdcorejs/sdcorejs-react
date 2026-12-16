---
artifact_id: execution-p03-input-events
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-INPUT-EVENTS

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-INPUT-EVENTS |
| Tasks | P03-015 |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 0e0ad995a926792923f0d2cb27c266609223b3ad |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Matched SdInput interaction flags to the v19 form connector and prevented repeated model notifications on synchronous blur from Enter.

## Changed files

Updated the input, form and field guides, input and operator tests, input playground, browser regression, manifest and roadmap.

## Architecture decisions

Normalize whitespace without dirtying a pristine control. Keep the accepted raw value available throughout Enter callbacks. Blur on a masked display does not touch its separate registered raw control. An edit still marks it dirty. Explicit submit validation touches all fields.

## Verification

Five new tests reproduced the failures. The first lint run caught a test render writing to an outer variable. The new tests now obtain their registry via renderHook. Typecheck, scoped lint, build, 51 focused tests, 45 live comparison tests, 22 desktop and mobile Chromium cases and the packaged consumer passed. The 450 initial comparisons and 232 action sequences all matched. The independent mask script passed 68,419 comparisons.

## Remaining work and known issues

Consumers that use masked fields must still reveal errors at submit via form.markAllAsTouched(). The isolated action probe compares the field and registry. Real popup and keyboard behavior is covered separately in Chromium.

## Next task

Review imperative focus and the optional event passed to clear, then complete the P03-015 integrated review before starting P03-016.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-INPUT-EVENTS.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
