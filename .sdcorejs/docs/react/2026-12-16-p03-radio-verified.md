---
artifact_id: execution-p03-radio-verified
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-RADIO-VERIFIED

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-RADIO-VERIFIED |
| Tasks | P03-020 |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | aa3825eefcfa6692956ff6181a0c49ad9d37821b |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Verified the radio group including required and disabled attributes, current view state, stable accessible IDs, visible error priority and selected text. Zero and false stay distinct valid selections.

## Changed files

Updated SdRadio, the ref and field flags, state tests, guide, radio showcase, keyboard, touch and package checks. Recorded the current Angular comparison and progress.

## Architecture decisions

Normalize field flags before registration. Report stable group and error identifiers through the ref. Dirty invalid fields have invalid semantics. Link the message after touch. Read the selected label from the latest controlled value even when the item array stays the same.

## Verification

Eight new checks initially failed. Added an explicit ref return type after typecheck caught error kind widening. Typecheck, focused lint, build, 76 focused tests, 13 live radio tests including the final label regression, 12 Chromium cases and the 57-entry consumer passed. Compared 2880 snapshots in 1152 configurations. All values, control states and events matched. Replacing the Angular item list also refreshed the 288 cached label differences.

## Remaining work and known issues

Angular can cache the prior viewed label. React intentionally shows the selected option immediately. Native grouping, safe link fallback, translated messages and the Ant indicator use the React implementation. The Angular probe isolated template, link, translation, empty and label peers.

## Next task

Resume P03-021 with scan input. Inspect device capability, cancellation and keyboard behavior. Keep the hardware limits visible and preserve the verified decoder and model contracts. Then continue P03-022, retaining the selection review before completing Forms.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-RADIO-VERIFIED.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
