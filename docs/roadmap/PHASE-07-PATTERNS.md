# Patterns · P07

## Objective and scope

Demonstrate working business flows and evaluate advanced modules. Follow the detailed scope in [the brief](MASTER-PROMPT.md), part 07. Use the symbol-to-task assignments in [the manifest](../parity/angular-baseline.json).

## Dependencies and Angular reference

Requires P06. Inspect modules/pattern, modules/* and advanced component entries at the [inventory revision](../parity/angular-inventory.json) and read the applicable secondary entry and shared dependencies before porting.

## Milestones and expected deliverables

- P07-001 — Customer and product search, create, update and master-detail with fixture records
- P07-002 — Modal, drawer, validation, notification and unsaved flows
- P07-003 — License and dependency decisions for advanced modules
- P07-004 — Reconcile all public symbols and residual backlog. Done with the [last check](checkpoints/P07-RECONCILIATION.md)
- P07-005 — Implement pattern detail. Done with the [patterns checkpoint](checkpoints/P07-PATTERNS.md)
- P07-006 — Implement pattern drawer. Done with the [patterns checkpoint](checkpoints/P07-PATTERNS.md)
- P07-007 — Implement pattern flow. Done with the [patterns checkpoint](checkpoints/P07-PATTERNS.md)
- P07-008 — Implement pattern form. Done with the [patterns checkpoint](checkpoints/P07-PATTERNS.md)
- P07-009 — Implement pattern header-actions. Done with the [patterns checkpoint](checkpoints/P07-PATTERNS.md)
- P07-010 — Implement pattern list. Done with the [patterns checkpoint](checkpoints/P07-PATTERNS.md)
- P07-011 — Implement pattern record-360. Done with the [patterns checkpoint](checkpoints/P07-PATTERNS.md)
- P07-012 — Implement pattern relation. Done with the [patterns checkpoint](checkpoints/P07-PATTERNS.md)
- P07-013 — Implement pattern select. Done with the [patterns checkpoint](checkpoints/P07-PATTERNS.md)
- P07-014 — Implement pattern split. Done with the [patterns checkpoint](checkpoints/P07-PATTERNS.md)
- P07-015 — Implement pattern states. Done with the [patterns checkpoint](checkpoints/P07-PATTERNS.md)
- P07-016 — Port and verify components/ai-chat. Done with the [writing checkpoint](checkpoints/P07-WRITING.md)
- P07-017 — Port and verify components/api-contract-builder. Done with the [builders checkpoint](checkpoints/P07-BUILDERS.md)
- P07-018 — Port and verify components/barcode. Done with the [writing checkpoint](checkpoints/P07-WRITING.md)
- P07-019 — Port and verify components/calendar. Done with the [planning checkpoint](checkpoints/P07-PLANNING.md)
- P07-020 — Port and verify components/ckeditor-styles. Angular only: the styles of the editors come with `sd-core.css`, see the [writing checkpoint](checkpoints/P07-WRITING.md)
- P07-021 — Port and verify components/code-editor. Done with the [builders checkpoint](checkpoints/P07-BUILDERS.md)
- P07-022 — Port and verify components/dispatch-board. Done with the [planning checkpoint](checkpoints/P07-PLANNING.md)
- P07-023 — Port and verify components/editor. Done with the [writing checkpoint](checkpoints/P07-WRITING.md)
- P07-024 — Port and verify components/editor-engine. Done with the [writing checkpoint](checkpoints/P07-WRITING.md)
- P07-025 — Port and verify components/form-generic. Done with the [builders checkpoint](checkpoints/P07-BUILDERS.md)
- P07-026 — Port and verify components/image-editor. Done with the [writing checkpoint](checkpoints/P07-WRITING.md)
- P07-027 — Port and verify components/kanban. Done with the [planning checkpoint](checkpoints/P07-PLANNING.md)
- P07-028 — Port and verify components/map-panel. Done with the [planning checkpoint](checkpoints/P07-PLANNING.md)
- P07-029 — Port and verify components/mini-editor. Done with the [writing checkpoint](checkpoints/P07-WRITING.md)
- P07-030 — Port and verify components/org-chart. Done with the [planning checkpoint](checkpoints/P07-PLANNING.md)
- P07-031 — Port and verify components/preview. Done with the [last check](checkpoints/P07-RECONCILIATION.md)
- P07-032 — Port and verify components/print-sheet. Done with the [writing checkpoint](checkpoints/P07-WRITING.md)
- P07-033 — Port and verify components/scheduler. Done with the [planning checkpoint](checkpoints/P07-PLANNING.md)
- P07-034 — Port and verify components/timeline. Done with the [planning checkpoint](checkpoints/P07-PLANNING.md)
- P07-035 — Port and verify modules. Done with the [last check](checkpoints/P07-RECONCILIATION.md)
- P07-036 — Port and verify modules/auth. Done with the [access checkpoint](checkpoints/P07-ACCESS.md)
- P07-037 — Port and verify modules/generic. Done with the [builders checkpoint](checkpoints/P07-BUILDERS.md)
- P07-038 — Port and verify modules/icon. Done with the [last check](checkpoints/P07-RECONCILIATION.md)
- P07-039 — Port and verify modules/keycloak. Done with the [last check](checkpoints/P07-RECONCILIATION.md), with a stand-in for the server
- P07-040 — Port and verify modules/layout. Done with the [layout module checkpoint](checkpoints/P07-LAYOUT.md)
- P07-041 — Port and verify modules/pattern. Done with the [patterns checkpoint](checkpoints/P07-PATTERNS.md)
- P07-042 — Port and verify modules/permission. Done with the [access checkpoint](checkpoints/P07-ACCESS.md)

## Acceptance and verification

Run local customer and product CRUD, permission, error, empty, loading, cancel and unsaved paths in a browser. Reconcile every symbol with the manifest. Each port includes public exports, source contract, documented differences, examples and test evidence. Use focused checks for individual tasks and full verification on integration.

## Known differences

Fixtures only. Review licenses before choosing editor, PDF or scheduler integrations.

## Remaining work and execution

Open work is the task list minus completed scope in [execution records](../../.sdcorejs/docs/react/) and [checkpoints](checkpoints/). See [current counts](MASTER-PLAN.md).

## Integration evidence

[The last check](checkpoints/P07-RECONCILIATION.md) compared the older components with Angular and settled every symbol that was partial or planned. It completes P07-004.

[Customer and product examples](../architecture/business-examples.md) and [P07 records](checkpoints/P07-RECORDS.md) cover P07-001 and P07-002 in the local fixture. The pattern components and application modules have separate tasks. Route-level permission enforcement, data access and persistence are outside these two sample screens.

[P07-031 source update](checkpoints/P08-PDF-CATALOGS.md) adds selectable text, optional PDF.js TextLayer and browser openInNewTab support to the work still planned. Test rendering without text support, cancellation and replacement, toolbar keyboard access, browser restrictions and host layout during text measurement.
