---
artifact_id: execution-p03-select-operator
artifact_kind: execution-doc
change_ref: core-react-roadmap
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-15-05-16-core-react-roadmap.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P03-SELECT-OPERATOR

| Field | Value |
| --- | --- |
| Phase | P03 |
| Milestone | P03-SELECT-OPERATOR |
| Tasks | P03-023 filter conditions |
| Date | 2026-12-15 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 85c540ceab26b7b660cff97d0e9d44af9103d4e3 |
| Angular inventory | 81176b46ae4ce4642163adc8b62b9a67483c4be8 |

## Completed work

Added controlled operators to SdSelect, including the no-data conditions and single-operator synchronization. The operator example now includes a delivery zone with a numeric zero value. All directly declared select inputs and events have React counterparts. The full package review stays open. Overall 34 of 167 tasks are complete.

## Changed files

Select, input, field and operator adapters, selection regression tests, package consumer probes, operator showcase and browser cases, component mapping, select guide and phase records.

## Architecture decisions

SdInput and SdSelect share the logic that synchronizes one implicit operator. Separate a condition lock from an externally disabled field to keep inline unlock available while omitting the value from submission. User choices can clear a required field in the no-data state. External assignments do not emit selection events.

## Verification

Read select.component.ts, select.component.html and operator-chip.component.ts at 81176b46. Reproduced five failing conditions before implementing. Passed 400 Vitest cases, six targeted Playwright cases on desktop and mobile with axe, typecheck, lint, formatting, builds, live parity and both isolated React 19.0.0 and 19.3.1 package probes with types and SSR. The preceding 85c540c revision passed 58 Chromium cases and GitHub workflow 49494169984.

## Remaining work and known issues

P03-023 remains partial. Automatic mapping does not verify browser semantics or the full Angular contract. Remote selection labels can revert when closing a search. Footer actions and virtual list behavior need additional tests. Of 1462 mapped symbols, 55 have verified baselines.

## Next task

Resume P03-006 and P03-023. Retain confirmed remote labels across subsequent queries and popup closure, guard stale results and test callbacks. Compare the Angular label-sync and read-state suites before updating any baselines.

## Recovery

Read AGENTS.md, the master plan and phase file, then compare this record with Git history and the parity manifest. Confirm the remote with git ls-remote and the checkpoint commit with git log -- docs/roadmap/checkpoints/P03-SELECT-OPERATOR.md. Follow the next task above. Restore the locked workspace with npm ci when present and rerun affected checks before further changes.
