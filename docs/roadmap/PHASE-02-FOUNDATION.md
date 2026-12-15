# Foundation · P02

## Objective and scope

Ship an installable library and interactive reference controls. Follow the detailed scope in [the brief](MASTER-PROMPT.md), part 07. Use the symbol-to-task assignments in [the manifest](../parity/angular-baseline.json).

## Dependencies and Angular reference

Requires P01. Inspect core, configurations, i18n, assets/scss, forms/models, components/button, forms/input at the [inventory revision](../parity/angular-inventory.json) and read the applicable secondary entry and shared dependencies before porting.

## Milestones and expected deliverables

- P02-001 — Initialize private npm workspaces, strict types, verification and ESM packaging
- P02-002 — Scoped configuration, provider and hooks
- P02-003 — Theme variables, sizing, typography and token overrides
- P02-004 — Typed messages, interpolation, fallback and five Ant locales
- P02-005 — Controlled validation and field state
- P02-006 — SdButton defaults, busy guard, throttle, icon slots and keyboard
- P02-007 — SdInput label, parent model, clear, focus, validation and events
- P02-008 — Public showcase, documentation, API playground and comparison
- P02-009 — Pack, install independently, verify SSR, browser and build

## Acceptance and verification

Clean install, strict consumer compile and SSR, build, unit, keyboard, mobile and axe. Verify provider isolation, callback order, parent updates and throttle. Each port includes public exports, source contract, documented differences, examples and test evidence. Use focused checks for individual tasks and full verification on integration.

## Known differences

Context replaces DI. Consumers own model and runtime settings.

## Remaining work and execution

Open work is the task list minus completed scope in [execution records](../../.sdcorejs/docs/react/) and [checkpoints](checkpoints/). See [current counts](MASTER-PLAN.md).
