# Sync · P08

## Objective and scope

Detect Angular drift without rewriting verified history. Follow the detailed scope in [the brief](MASTER-PROMPT.md), part 07. Use the symbol-to-task assignments in [the manifest](../parity/angular-baseline.json).

## Dependencies and Angular reference

Requires P07. Inspect AGENTS.md, all entry points, exports, asset and dependency graph at the [inventory revision](../parity/angular-inventory.json) and read the applicable secondary entry and shared dependencies before porting.

## Milestones and expected deliverables

- P08-001 — Validate per-symbol compatibility and baseline semantics
- P08-002 — Read-only inventory, report, check, diff and verify with fixtures
- P08-003 — Check five project skills, references and discovery
- P08-004 — Document sync and rehearse a scoped update

## Acceptance and verification

Fixture-test new, removed, renamed and shared symbols. Run offline CI and a live comparison separately. Reject invalid mappings. Each port includes public exports, source contract, documented differences, examples and test evidence. Use focused checks for individual tasks and full verification on integration.

## Known differences

Only verified rows advance their own baseline. Inventory SHA is a comparison anchor.

## Remaining work and execution

Open work is the task list minus completed scope in [execution records](../../.sdcorejs/docs/react/) and [checkpoints](checkpoints/). See [current counts](MASTER-PLAN.md).

## Independent verification

[P08 synchronization](checkpoints/P08-SYNC.md) exercises the four tooling tasks against the current inventory. After the first independently verified function, the historical diff groups the 1,461 comparison-only rows separately from the single verified row. The PDF change affects none of that verified row. Re-run the checks when upstream phases add or change mappings. The tooling gate does not close unimplemented product phases.

[P08 clock comparison](checkpoints/P08-CLOCK.md) adds a reproducible comparison against three reviewed v19 value modules. Fourteen additional symbols have independently reviewed baselines. Keep the two UI entries partial.

[Angular 085d4788d](checkpoints/P08-ANGULAR-085D478.md) moves the snapshot to the Angular commit of 2026-12-21 and ports its changes to the modules that React already has. The rest of the port follows [eight batches](../../.sdcorejs/plans/react/2026-12-22-remaining-port.md).

[Angular 3.15](checkpoints/P10-ANGULAR-3-15.md) moves the snapshot to `f10b97102` of 2026-12-29 and ports the 19 changes that React did not have.

[PDF catalog refresh](checkpoints/P08-PDF-CATALOGS.md) accounts for the new SdPdfTextLayer export and openInNewTab method. All five message catalogs match 1,744 entries per language. The 58 verified source revisions stay pinned.
