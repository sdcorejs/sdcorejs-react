# Services · P05

## Objective and scope

Provide per-application services and framework-independent utilities. Follow the detailed scope in [the brief](MASTER-PROMPT.md), part 07. Use the symbol-to-task assignments in [the manifest](../parity/angular-baseline.json).

## Dependencies and Angular reference

Requires P04. Inspect services, handlers, interceptors, utilities, pipes, directives at the [inventory revision](../parity/angular-inventory.json) and read the applicable secondary entry and shared dependencies before porting.

## Milestones and expected deliverables

- P05-001 — Provider lifecycle and API error boundary
- P05-002 — Retry, timeout, interceptors, cancellation, loading
- P05-003 — Cache invalidation, persistence, graph serialization and restoration
- P05-004 — Bind notification, loading, unsaved changes and viewport to UI
- P05-005 — Port and verify directives
- P05-006 — Port and verify handlers
- P05-007 — Port and verify interceptors
- P05-008 — Port and verify pipes
- P05-009 — Port and verify services
- P05-010 — Port and verify services/api
- P05-011 — Port and verify services/cache
- P05-012 — Port and verify services/confirm
- P05-013 — Port and verify services/date-time
- P05-014 — Port and verify services/excel
- P05-015 — Port and verify services/loading
- P05-016 — Port and verify services/notify
- P05-017 — Port and verify services/persistence
- P05-018 — Port and verify services/query-params
- P05-019 — Port and verify services/storage
- P05-020 — Port and verify services/task
- P05-021 — Port and verify services/unsaved-changes
- P05-022 — Port and verify services/viewport
- P05-023 — Port and verify utilities
- P05-024 — Port and verify utilities/data-state
- P05-025 — Port and verify utilities/extensions
- P05-026 — Port and verify utilities/models
- P05-027 — Port and verify utilities/read-state
- P05-028 — Port and verify utilities/theme

## Acceptance and verification

Unit test restoration, version and expiry, failures, abort and timer cleanup. Integrate with provider and components using fixture requests. Each port includes public exports, source contract, documented differences, examples and test evidence. Use focused checks for individual tasks and full verification on integration.

## Known differences

Use fetch and AbortSignal, React hooks and plain functions in place of RxJS bindings.

## Remaining work and execution

Open work is the task list minus completed scope in [execution records](../../.sdcorejs/docs/react/) and [checkpoints](checkpoints/). See [current counts](MASTER-PLAN.md).

## Request and persistence scope

[The last check](checkpoints/P07-RECONCILIATION.md) completes P05-010, P05-025 and P05-028. The request options of HttpClient and the color ramps are accepted differences.

[The task service](checkpoints/P04-STRUCTURE.md) implements P05-020 for polling, server-sent events and manual progress, and P05-012, P05-016, P05-021 and P05-022. The provider shows messages and questions, which covers their part of P05-004. Injection tokens, the router guard and the form adapter have Angular-only decisions. P05-018 is complete, because it holds internal helpers for the Angular router.

[The helpers](checkpoints/P05-HELPERS.md) implement P05-005 to P05-008, P05-014, P05-025, P05-027 and P05-028, and the types of P05-026. They also record the Angular-only tokens of P05-010, P05-011, P05-017 and P05-019. P05-023 is complete, because its only export holds positions for Angular overlays.

[The comparison](checkpoints/P05-COMPARISON.md) ran every service and helper side by side with Angular. It completes P05-005 to P05-008, P05-011, P05-012, P05-014 to P05-017, P05-019 to P05-022, P05-024, P05-026 and P05-027. P05-010 stays open, because the request options of HttpClient have no counterpart. P05-025 stays open for the file picker and the downloads of SdUtilities. P05-028 stays open for the color ramps.

[P05 request and persistence](checkpoints/P05-SERVICES.md) verifies retry, timeout, interceptors, cancellation, overlay lifetime, invalidation, restoration and shared graph identity for P05-002 and P05-003. The service provider is covered by Strict Mode and SSR tests. Continue P05-001 with error boundary integration.

[P05 date-time](checkpoints/P05-ZONE.md) supports the upcoming calendar controls. The time service uses the configured IANA zone and @sdcorejs/utils 1.3.2. The user-facing contract is distinct from the private Angular injection helpers. See the [conversion matrix](../../projects/sdcorejs-react/services/date-time/sd-date-time.md).

[Hosted verification 49481308754](https://github.com/sdcorejs/sdcorejs-reactjs/actions/runs/49481308754) passed at `1d3eb61e559ab600c48fdf72e0593acaad68e052`. P05-013 is complete for the public service. The two ɵ exports support Angular injection and have explicit Angular-only decisions. The public constructor and hook cover standalone and provider use.
