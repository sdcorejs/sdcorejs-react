---
name: sdcorejs-angular-to-react
description: "Port or synchronize one SDCoreJS Angular component, form or model to Core React. Use for requests like “Đồng bộ SdButton” or “Implement SdTable tương ứng”."
---

# SDCoreJS angular-to-react

1. Read React AGENTS.md and ../sdcorejs-angular/AGENTS.md, including the latter at the requested commit. Resolve the canonical workspace there. Record git rev-parse HEAD or the exact requested SHA. Use git show for historical reads. Never edit Angular.
2. Follow src/public-api.ts and feature index.ts to the class, models, templates, injection tokens, styles, tests and docs. Check inheritance, aliases, coercion, null handling, defaults, public methods, outputs, timings and dependencies. Compare with existing React contracts before coding.
3. Produce a mapping with Angular evidence, React prop/type, default, event, behavioral check and exception. For example, verify forms/input/src/input.component.ts valueModel alias model and independent sdChange before choosing model, onModelChange and onSdChange. Preserve generic types. Translate TemplateRef to render props/ReactNode and services to hooks/context where appropriate.
4. Implement only the requested scope. Apply sdcorejs-antd, add interaction and type tests including invalid states and callback order, update docs and stories. Run sdcorejs-parity-check. Update the tracker with exact SHA and evidence, leaving gaps partial.

## Workspace reference

Use the [current project checklist](references/workspace.md) before changing or evaluating this library.
