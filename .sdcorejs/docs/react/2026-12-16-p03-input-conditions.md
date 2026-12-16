---
artifact_id: execution-p03-input-conditions
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-INPUT-CONDITIONS

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-INPUT-CONDITIONS |
| Tasks | P03-015 |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 35f76948fbbc226e49d6b447a09d87bb276f8c84 |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Fixed condition locks in SdInput. Choosing NULL or NOT_NULL clears an existing value even when a parent supplied it while locked. The editor stays mounted in inline mode and focus returns to the field on unlock.

## Changed files

Updated the field and guide, added input.operator.spec.tsx, extended the operator example and browser suite, and updated parity, roadmap and forms progress.

## Architecture decisions

Reuse the internal form hook to distinguish explicit disablement from a temporary condition lock. Protect read-only and disabled owners. Keep a keyboard-accessible menu in both modes. Use the v19 forms-input- prefix for inline input and menu automation IDs.

## Verification

All three new regression tests failed before the fix. Typecheck, scoped lint, production build, 46 focused tests, 40 live input tests, 20 desktop and mobile Chromium cases, 450 initial comparisons and packed consumer checks for 57 entries passed. All 40 explicit condition comparisons matched the isolated Angular field across five sequences and eight model values. Each side was sampled before transferring focus across documents.

## Remaining work and known issues

The reference inline template omits the menu. The React trigger prevents an inescapable lock. The wider 232-case interaction probe found five normalization dirty-state differences and 48 masked touch differences, separate from the condition sequences. These remain open.

## Next task

Continue P03-015. Align trimming, nested blur and masked interaction flags. Repeat the action probe and integrated review before promotion.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-INPUT-CONDITIONS.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
