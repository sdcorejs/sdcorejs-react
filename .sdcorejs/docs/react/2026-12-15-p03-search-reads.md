---
artifact_id: execution-p03-search-reads
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-SEARCH-READS

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-SEARCH-READS |
| Tasks | P03-006 and P03-023 asynchronous selection reads |
| Date | 2026-12-15 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | a4bc34df8a446045e5e717d93b2648583b9a7c90 |
| Angular inventory | 81176b46ae4ce4642163adc8b62b9a67483c4be8 |

## Completed work

Fixed selected labels that reverted to raw keys after the popup closed. Both controls retain accepted records across searches and support retry per failure. The two warehouse lookups exercise this behavior. Overall progress remains 34 of 167 tasks with P01, P02 and P08 complete.

## Changed files

Selection source and nine focused tests, select and autocomplete guides, warehouse examples, desktop and mobile browser tests, parity manifest, differences, component matrix, phase document and plan.

## Architecture decisions

Share accepted records within one stable loader, checksum and value/display field scope. Isolate typed keys with Map and compare supported checksum values by canonical content. Replaying an old cached page never overwrites a newer label. Each failure owns its own retry. Unmounting cancels acceptance before late results can update the cache. No dependency added.

## Verification

Compared the Angular select label-sync and read-state tests, autocomplete read-state tests and shared state implementation at 81176b46. Reproduced five label failures, stale retry and mutable snapshots, then passed 21 selection tests including nine new cases. Six targeted Chromium cases with axe, strict types, lint, formatting, builds, live parity, 57 packaged imports, SSR and isolated types passed on both React 19.0.0 and 19.3.1. The preceding a4bc34d passed 400 Vitest tests and GitHub workflow 49495681326.

## Remaining work and known issues

Long-lived high-cardinality searches may retain many cached records. A loader that ignores replacement can continue work. Unresolved keys are not manufactured as typed rows. IME, retry via keyboard, virtual lists and footer actions remain under review. 55 of 1462 symbols have verified baselines. P09-005 remains open.

## Next task

Continue P03-023. Compare forms/select/src/select-footer-action.directive.ts and shouldRenderFooterAction with the React renderFooter callback. Cover asynchronous predicates and stale results. Revisit keyboard and retry behavior with P03-006. Use the existing branch and preserve the read-only Angular and Utils trees.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-SEARCH-READS.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
