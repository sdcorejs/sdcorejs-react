# React controls and Angular parity

Match the layout, API and behavior of the Angular v19 reference. Ant Design supplies the visual language of React. Use its native component and theme defaults first. Compare task flow, grouping, content order and responsive behavior across frameworks. Pixel matching an Angular screenshot is outside the acceptance criteria.

| Contract | React presentation | Check in the running showcase |
| --- | --- | --- |
| Field names, required state, validation and focus | One linked label above each ordinary editor. Explicit placeholders stay inside. Legacy `labelPlacement` and `floatLabel` are accepted for compatibility. Compact inline editors retain an accessible name. | Click the label, Tab, type, clear and blur. Check empty, filled and invalid fields for overlap or movement. |
| Button actions, type, color, size, loading and disabled | Start with the Ant button shape and state styles. Use SD tokens for public size and color contracts. Keep every icon inside the hit target. | Check the default, hover, pointer down, keyboard focus, loading and disabled states, including icon-only and menu triggers. |
| Operators and table filters | Keep operator, arrow, value and clear action distinct. Give the focused editor one indicator around its control. | Open, choose, type, clear and Tab through adjacent controls. Check long Vietnamese text and narrow columns. Inspect tooltip contrast and label visibility while the tooltip is open. |
| Modal and drawer dismissal, title and content | Align the close action to the trailing edge. Use the Ant header without an added accent rule. | Open with the keyboard, dismiss by close and Escape, and check focus returns to the trigger. |

Use `sdcorejs-design` when planning and `sdcorejs-review` after implementation. Inspect screenshots of real interactions at desktop and phone widths in light and dark themes. Reopen affected routes after fixes. Record exact routes, states, browser, checks and limitations in the execution checkpoint. Automated geometry and accessibility checks complement human inspection.

Use [the browser regression suite](../../e2e/visual-controls.spec.ts) to check the shared controls. Keep exceptions local and explain their purpose. A visual difference alone does not justify changing a public prop, callback order, keyboard interaction, validation, localization or persisted value.
