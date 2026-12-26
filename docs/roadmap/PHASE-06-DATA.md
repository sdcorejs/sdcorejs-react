# Data · P06

## Objective and scope

Build typed local and remote enterprise data workflows. Follow the detailed scope in [the brief](MASTER-PROMPT.md), part 07. Use the symbol-to-task assignments in [the manifest](../parity/angular-baseline.json).

## Dependencies and Angular reference

Requires P05. Inspect components/table, tree, query-*, file workflows, forms/entity-picker at the [inventory revision](../parity/angular-inventory.json) and read the applicable secondary entry and shared dependencies before porting.

## Milestones and expected deliverables

- P06-001 — Freeze table, tree and query dependency and API matrices
- P06-002 — Table models, columns and local rendering
- P06-003 — Page, sort, filter and remote data races
- P06-004 — Selection, headers, custom cells, row actions and status
- P06-005 — Column resize, reorder, visibility, fixing and persistence
- P06-006 — Tree rows, grouping, aggregates and editing
- P06-007 — Import, export, performance, responsive and mobile
- P06-008 — Tree selection, expansion, checks, lazy and custom nodes
- P06-009 — Query groups, operators, validation and serialization
- P06-010 — Entity picker, advanced tree select and remote lookup
- P06-011 — File workflows, Excel and audit integration
- P06-012 — Port and verify components/audit-diff
- P06-013 — Port and verify components/file-explorer
- P06-014 — Port and verify components/import-excel
- P06-015 — Port and verify components/query-bar
- P06-016 — Port and verify components/query-builder
- P06-017 — Port and verify components/table
- P06-018 — Port and verify components/tree
- P06-019 — Port and verify components/upload-file
- P06-020 — Port and verify forms/entity-picker

## Acceptance and verification

Check typed generics, query state, stale and failed requests, selection after paging, large fixtures, keyboard and mobile. Profile large lists and test persisted state. Each port includes public exports, source contract, documented differences, examples and test evidence. Use focused checks for individual tasks and full verification on integration.

## Known differences

Separate data processing from Ant Design rendering and use adapters for templates.

## Remaining work and execution

Open work is the task list minus completed scope in [execution records](../../.sdcorejs/docs/react/) and [checkpoints](checkpoints/). See [current counts](MASTER-PLAN.md).

## Renderer milestone

[The last check](checkpoints/P07-RECONCILIATION.md) completes P06-001 to P06-016, P06-019 and P06-020. P06-017 (table) and P06-018 (tree) are ported and compared, and wait for the review of the owner.

[P06 readers](checkpoints/P06-READERS.md) combines P06-002 through P06-004 and P06-008 in a limited renderer. It exercises local table selection, sorting and filtering on two viewport sizes. Deterministic tests cover server reads, lazy trees and stale results. Keep package reviews open for the advanced table columns, personalization, mobile cards, editing, commands and search listed in the feature contracts.
