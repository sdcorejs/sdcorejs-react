---
name: sdcorejs-antd
description: "Adapt Ant Design to SDCoreJS React, map SD props and states, customize tokens, accessibility, styling, responsiveness and localization."
---

# SDCoreJS antd

Read the React AGENTS.md and corresponding canonical Angular source first. Inspect the installed Ant Design version and supported APIs. Write a mapping of SD props, defaults, normalized values and callback payloads to private Ant properties. Never extend vendor props as the public interface.
For SdButton check type, color, title, htmlType and loading independently. Angular type light is a visual convention, not a native button type. Guard duplicate activation for busy and disabled states. Preserve accessible names, semantic roles, focus and keyboard interaction.
Use ConfigProvider for token and locale overrides, scoped styles and documented APIs. Avoid coupling to internal DOM classes. Preserve import granularity. Cover theme variants, narrow and desktop widths, long labels, error and disabled states with stories and user-event tests, then Playwright and axe on the affected UI. Report coverage limits and any public type leaks.

## Workspace reference

Use the [current project checklist](references/workspace.md) before changing or evaluating this library.
