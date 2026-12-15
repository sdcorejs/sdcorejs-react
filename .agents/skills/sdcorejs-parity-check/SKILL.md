---
name: sdcorejs-parity-check
description: "Audit public API and behavior across Angular and Core React, review an individual port, or inventory missing components. Use for “Review SdInput” or “component chưa được port”."
---

# SDCoreJS parity-check

Default to read-only. Read /workspace/sdcorejs-reactjs/AGENTS.md and Angular AGENTS.md. Confirm canonical paths and SHAs. For a full inventory run node /workspace/sdcorejs-cloud/inventory.mjs and compare by feature and symbol against actual React exports and docs/angular-parity.md. Inspect aliases, secondary modules, internal ɵ names and removed exports separately. Reconfirm directives, models and services outside the component inventory.
For each symbol compare names, generics, defaults, union values, nullability, methods, events and ordering. Check validation, readonly vs disabled, loading, reset, errors, locale and keyboard. For tables include mobile views, sort, filters, selection, pagination and stale requests.
Return a table of source paths and lines, expected vs actual, evidence, accepted deviations and gaps. Distinguish unported, partial, unverified and verified. An internal symbol need not become public. When asked to update parity, record the exact SHA, tests and accepted reasons. Never convert an unrun comparison into a pass.

## Workspace reference

Use the [current project checklist](references/workspace.md) before changing or evaluating this library.
