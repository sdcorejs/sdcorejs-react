---
artifact_id: execution-p03-datetime-verified
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-DATETIME-VERIFIED

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-DATETIME-VERIFIED |
| Tasks | P03-012 |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 4bf19cba6cab164a453bddb188d658e0f464d904 |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Verified SdDatetime against the pinned Angular v19 contract. The library has 65 verified inventory entries and 13 of 28 forms reviews are complete. P03-013 and P03-014 were completed earlier.

## Changed files

Updated manifest, parity table, differences, alpha audit, master plan and forms progress. See P03-DATETIME-PANEL and P03-DATETIME-CLOCK for implementation and regressions.

## Architecture decisions

Use one shared calendar for navigation and a localized clock for draft time. Confirm commits. Cancel and dismissal discard the draft. Validate civil dates before resolving missing local times. The input ref and named form entry expose display text and the registered model respectively.

## Verification

All 589 blobs matched 4bf19cb. Clean npm ci and npm run verify passed with 536 Vitest tests in 72 files, 110 Playwright cases, build, types, lint, format, parity and packed consumer imports, types and SSR. Both React 19.0.0 and 19.3.1 passed across 57 entries. All 188 theme and route checks passed. The clock audit covered 30,756 cases across two host zones. GitHub run 49704975425 passed.

## Remaining work and known issues

The accessible time controls differ visually from the Angular Material extension. Chromium covers desktop and mobile emulation. Physical devices, other engines and the full timezone database are outside this run.

## Next task

Resume P03-015 with SdInput. Review attribute transforms, condition locks and controlled callbacks. Preserve the eleven previously verified mask contracts.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-DATETIME-VERIFIED.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
