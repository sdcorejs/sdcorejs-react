---
name: sdcorejs-react
description: "Develop, refactor or document SDCoreJS Core React modules, hooks, exports and strict TypeScript contracts. Use for Core React implementation work."
---

# SDCoreJS react

1. Work from /workspace/sdcorejs-reactjs. Read AGENTS.md, the current package exports and docs/angular-parity.md. Inspect the corresponding canonical Angular implementation first, even for a small prop change. If no equivalent exists, say what you searched and separate the new design from parity.
2. Check ../sdcorejs-utils/package.json and tests for a framework-independent utility before creating helpers. Import documented subpaths only. Keep vendor adapters private and public types stable. Prefer pure derivation, controlled inputs and cleanup for subscriptions. Make SSR and hydration predictable.
3. Group the component, public contracts, internal mapper, tests, story and docs by feature. Check type-only imports and both root and module exports from a consumer. Verify declaration output, empty and error states, keyboard use and localization.
4. Follow the React manifest's own validation commands. The cloud probe is separate. Report the source SHA, tested scope and justified deviations. Never bootstrap production code merely to perform an environment check.

## Workspace reference

Use the [current project checklist](references/workspace.md) before changing or evaluating this library.
