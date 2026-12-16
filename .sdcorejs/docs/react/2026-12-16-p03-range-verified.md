---
artifact_id: execution-p03-range-verified
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-RANGE-VERIFIED

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-RANGE-VERIFIED |
| Tasks | P03-011 |
| Date | 2026-12-16 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | b645fca371bd5b974c58bf5712ad282ccd39bc6f |
| Angular inventory | 4aa403a16790db3d544f3b005d49a7f01788a25b |

## Completed work

Verified SdDateRange and the named SdDateRangeValue against the pinned v19 package. This closes 12 of 28 forms reviews, with 64 verified inventory entries across the library.

## Changed files

Updated manifest, parity table, differences, roadmap and forms progress. The three implementation checkpoints are P03-RANGE-PANEL, P03-RANGE-FORM and P03-RANGE-INLINE.

## Architecture decisions

Use one form key, two typed endpoints and a shared date picker. Each changed click emits the final pair for that action. The pending start survives Escape. The editor ref always contains native days. In a provider zone or with a transform, parent registration follows endpoint equality. React owns parent replacements and focus return.

## Verification

All 580 tracked blobs from b645fca matched in the clean copy. npm ci and npm run verify passed with 525 tests across 72 files, 106 desktop and mobile Chromium cases, production build, typecheck, lint, format, parity, strict consumer types and SSR across 57 package entries. The React 19.0.0 floor also passed. All 188 light and dark route checks passed. Live parity ran 18 range tests. See the range guide for 1296 calendar snapshots, 396 initial registrations and the deliberate handling of intermediate model emissions.

## Remaining work and known issues

Keyboard and touch coverage uses Chromium including mobile emulation. Angular Material can briefly publish a stale end on a restart. React suppresses that intermediate event. Each endpoint has a separate floating label. The parent controls reset.

## Next task

Continue P03-012. Verify the time spinner against @sdcorejs/angular-material-datetime 1.0.4 and combine it with shared navigation, explicit confirmation and an inline trigger.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-RANGE-VERIFIED.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
