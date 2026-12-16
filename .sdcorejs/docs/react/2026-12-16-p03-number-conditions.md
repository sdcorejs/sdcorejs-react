---
artifact_id: execution-p03-number-conditions
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-NUMBER-CONDITIONS

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-NUMBER-CONDITIONS |
| Tasks | P03-017 |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | e83cf88c767e05a820685984c606b99af24cf528 |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Added the numeric condition prefix, operators, operator and onOperatorChange. Zero is a present value. An explicit no-data choice clears it once and temporarily excludes the named entry. Returning to a comparison focuses the number editor.

## Changed files

Updated SdInputNumber, numeric ref and props, the shared text and number flag conversion, tests, guide, operator showcase, browser and consumer scenarios, manifest and roadmap.

## Architecture decisions

Use the existing form lock and operator adapter. Keep the menu in inline mode. Convert bare and string boolean flags before rendering. Preserve the previous numeric dirty flag on a filter change. Explicit editor clears still count as edits in React.

## Verification

Five new tests reproduced missing behavior. The first live comparison found 60 dirty-state differences across 128 choices. Revised the test expectation using the observed v19 behavior and verified preservation of a prior edit. All 128 sequences now match across both number formats. Typecheck, scoped lint, production build, 77 focused tests, 9 live number tests, 26 Chromium checks and the 57-entry packaged consumer passed.

## Remaining work and known issues

The React inline condition remains accessible and readonly fields guard menu changes. The v19 template omits the inline prefix. Numeric behavior is still partial. The operator handler is covered in isolation on the reference side and with the real menu in Chromium on React.

## Next task

Continue P03-017 with numeric parsing, paste selection, IME, ref and validation behavior. Check both grouping formats before promoting the component. P03-018 is already complete.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-NUMBER-CONDITIONS.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
