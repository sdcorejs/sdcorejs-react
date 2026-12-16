---
artifact_id: execution-p03-chip-attributes
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-CHIP-ATTRIBUTES

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-CHIP-ATTRIBUTES |
| Tasks | P03-008 |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 0acb050b03121fd969f607bc2f3276d4f3d37c04 |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Normalize chip flags, nullable options and form names. Expose current editor identifiers, distinct chips and viewed state via the ref. Add visible feedback for hidden validation and full counters. Match desktop sizing for all three scales with larger touch targets.

## Changed files

Shared chip field and options, editors, calendar flag bindings, chip tests, styles, documentation, three interactive size examples, browser and consumer probes, parity notes and roadmap.

## Architecture decisions

Coerce bound flags once before form registration. Keep disabled and readonly distinct. Use the shared theme dimensions, with explicit line height for the editor and overflow control. Preserve space when there are no values to clear. Legacy aliases carry a type deprecation notice.

## Verification

Verify React 49690628595 passed on the preceding commit. Angular 19.2.21 TestBed with the pinned component and simple peers found 848 mismatches in 1,800 input combinations before normalization and zero afterwards. The lifecycle probe and 10,080 input cases passed. Two regression cases failed before implementation. The compiler lint required moving calendar option normalization before memoization. The desktop size test exposed inherited line height, then the touch test exposed the overflow button specificity. All 14 targeted browser cases passed after fixing both, including axe. Typecheck, scoped lint, formatting, builds, 55 Vitest checks including 24 parity cases, live verification with 23 chip tests, external packages with React 19.0.0 and 19.3.1 and 57 type and SSR imports passed.

## Remaining work and known issues

The isolated reference used nullable Material template input checking and simple view, label, icon, directive and translation peers. It is not a full upstream build. Test geometry covers Chromium and emulated touch. Baseline review awaits clean integration. The calendar trigger remains partial.

## Next task

Run a clean install and verify this tree. Compare P03-009 trigger, keyboard, date model and panel against the pinned calendar. Review the P03-008 baseline after integration passes.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-CHIP-ATTRIBUTES.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
