---
artifact_id: execution-p03-input-attributes
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-INPUT-ATTRIBUTES

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-INPUT-ATTRIBUTES |
| Tasks | P03-015 |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 977afd7451224207f2e81fd01410ca872ffa310e |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Implemented SdInput attribute transforms and editor IDs. The dependent color picker uses the same required, readonly and disabled rules. The interactive example demonstrates blurOnEnter and numeric length limits.

## Changed files

Updated the input model, adapter, text and color components, tests, guides, showcase, consumer checks, browser scenarios, parity records and forms plan.

## Architecture decisions

Normalize six boolean options and two optional lengths at the component boundary. Keep validation, counter and diagnostics consistent. Preserve mask formatting and prevent password disclosure in automation attributes. Share the existing flag conversion with the color control.

## Verification

Three new tests failed before the fix. All 43 focused tests passed after the fix. Live verification ran 37 input and 5 color tests. All 450 isolated initial states matched the v19 input, up from 350. Typecheck, lint of changed files, production build, 18 desktop and mobile Chromium cases, and the 57-entry React 19.3.1 consumer passed.

## Remaining work and known issues

Initial state comparison isolates projected peers. The condition menu and locked parent value still need dedicated review. P03-016 remains open for the native color picker and full color contract.

## Next task

Continue P03-015. Keep inline conditions reachable while locked, preserve the callback sequence on explicit choices and compare the form and model through user actions.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-INPUT-ATTRIBUTES.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
