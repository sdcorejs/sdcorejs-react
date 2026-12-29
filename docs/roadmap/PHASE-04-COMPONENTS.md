# Components · P04

## Objective and scope

Preserve Angular layout, API, navigation and overlay behavior. Use [Ant Design presentation and interaction states](../conventions/react-controls.md) for React. Follow the detailed scope in [the brief](MASTER-PROMPT.md), part 07. Use the symbol-to-task assignments in [the manifest](../parity/angular-baseline.json).

## Dependencies and Angular reference

Requires P03. Inspect components, modules/icon at the [inventory revision](../parity/angular-inventory.json) and read the applicable secondary entry and shared dependencies before porting.

## Milestones and expected deliverables

- P04-001 — Button actions, indicator and menu keyboard navigation
- P04-002 — Overlay focus, responsive layout, navigation and feedback integration
- P04-003 — Port and verify components
- P04-004 — Port and verify components/anchor
- P04-005 — Port and verify components/autoid-inspector
- P04-006 — Port and verify components/avatar
- P04-007 — Port and verify components/badge
- P04-008 — Port and verify components/breadcrumb
- P04-009 — Port and verify components/button
- P04-010 — Port and verify components/card
- P04-011 — Port and verify components/data-state
- P04-012 — Port and verify components/highlight
- P04-013 — Port and verify components/inform
- P04-014 — Port and verify components/job-progress
- P04-015 — Port and verify components/modal
- P04-016 — Port and verify components/modal-resizable (ported, then removed on 2026-12-29 on the owner's decision)
- P04-017 — Port and verify components/operator
- P04-018 — Port and verify components/quick-action
- P04-019 — Port and verify components/section
- P04-020 — Port and verify components/side-drawer
- P04-021 — Port and verify components/splitter
- P04-022 — Port and verify components/stepper
- P04-023 — Port and verify components/tab
- P04-024 — Port and verify components/tab-router
- P04-025 — Port and verify components/view
- P04-026 — Port and verify components/view-tabs
- P04-027 — Port and verify components/window

## Acceptance and verification

Exercise responsive and dark mode stories, keyboard, dismissal, focus restoration and translated names. Verify typed inputs, events and edge cases. Each port includes public exports, source contract, documented differences, examples and test evidence. Use focused checks for individual tasks and full verification on integration.

## Known differences

Use scoped Ant Design overlays and render slots. Extract service interfaces to avoid cycles.

## Remaining work and execution

Open work is the task list minus completed scope in [execution records](../../.sdcorejs/docs/react/) and [checkpoints](checkpoints/). See [current counts](MASTER-PLAN.md).

## Integration status

[The last check](checkpoints/P07-RECONCILIATION.md) compared the display components, the button, the modal and the side drawer with Angular and completes the phase.

[P04 layout](checkpoints/P04-STRUCTURE.md) implements P04-004, P04-008, P04-014, P04-016, P04-018, P04-019, P04-021, P04-022, P04-023, P04-025 and P04-027. All of them [ran side by side](checkpoints/P05-COMPARISON.md) with Angular. P04-004, P04-014 and P04-025 are complete. The others stay open for the properties and internal exports listed in the manifest. P04-005 and P04-026 came with the [access checkpoint](checkpoints/P07-ACCESS.md). P04-024 came with the [tab router checkpoint](checkpoints/P04-TAB-ROUTER.md). It needs no router of its own, by decision of the owner. The selection bar of P04-018 follows the table. P04-019 and P04-026 are complete with the [layout module checkpoint](checkpoints/P07-LAYOUT.md).

[P04 display and actions](checkpoints/P04-DISPLAY.md) verifies the P04-001 action menu, indicator, Escape, keyboard command and focus restoration. The six display packages have live examples and partial mappings. Reconcile all linked API differences before closing their independent package reviews. They, the modal and the side drawer have not run side by side with Angular.
