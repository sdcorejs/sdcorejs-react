# React controls and Angular parity

Match the layout, API and behavior of the Angular v19 reference. Ant Design supplies the visual language of React. Use its native component and theme defaults first. Compare task flow, grouping, content order and responsive behavior across frameworks. Pixel matching an Angular screenshot is outside the acceptance criteria.

| Contract | React presentation | Check in the running showcase |
| --- | --- | --- |
| Field names, required state, validation and focus | One linked label above each ordinary editor. Explicit placeholders stay inside. Legacy `labelPlacement` and `floatLabel` are accepted for compatibility. Compact inline editors retain an accessible name. | Click the label, Tab, type, clear and blur. Check empty, filled and invalid fields for overlap or movement. |
| Button actions, type, color, size, loading and disabled | Start with the Ant button shape and state styles. Use SD tokens for public size and color contracts. Keep every icon inside the hit target. | Check the default, hover, pointer down, keyboard focus, loading and disabled states, including icon-only and menu triggers. |
| Operators and table filters | Keep operator, arrow, value and clear action distinct. Give the focused editor one indicator around its control. | Open, choose, type, clear and Tab through adjacent controls. Check long Vietnamese text and narrow columns. Inspect tooltip contrast and label visibility while the tooltip is open. |
| Modal and drawer dismissal, title and content | Align the close action to the trailing edge. Use the Ant header without an added accent rule. | Open with the keyboard, dismiss by close and Escape, and check focus returns to the trigger. |

Use `sdcorejs-design` when planning and `sdcorejs-review` after implementation. Inspect screenshots of real interactions at desktop and phone widths in light and dark themes. Reopen affected routes after fixes. Record exact routes, states, browser, checks and limitations in the execution checkpoint. Automated geometry and accessibility checks complement human inspection.

## Sizing and contrast

For a new port, render an Ant Design example with the same content and size, then compare it with the SD control in the running application. Check the computed font family as well as weight and color. Compare the control bounds before and after typing. Check validation, clear actions, and pointer and keyboard focus separately.

| Property | React default | Reason |
| --- | --- | --- |
| Single-line controls | Ant small, medium and large are 24, 32 and 40 px at the pinned version. Use a minimum of 44 px for touch fields and standalone actions. | Preserve the named sizes and allow larger content or an explicit theme override. |
| Form labels | Ant font stack, 14 px regular text, 22 px line height and an 8 px gap at the default size. | An example and its form use the same typography. A required mark uses the error color. Helpers remain secondary. |
| Adjacent actions | Set a medium action beside a medium editor. Align their bottom edges and wrap the action on narrow screens. | The button default remains small. Centering against the full area including the caption puts the button too high. |
| Affixes | Keep picker icons visible. Reserve vertical room inside the control for clear and picker actions. | Typing and clearing preserve the height. When Tab reaches an action, it receives the only focus outline. An invalid field retains its error border. |
| Primary colors | Use Ant deep blue with white text for default solid actions. Preserve a lighter accent for dark text actions. | White against the standard light blue falls below 4.5:1 for small text. Applications can supply their own primary and contrast pair. |

Check the [record, booking and keyboard selection scenarios](../../e2e/ant-fields.spec.ts) against the built theme. For a filled selection, check the indicator against the selected background, including the first and last item in a scrolling group. The [provider tests](../../projects/sdcorejs-react/core/provider.spec.tsx) compare the shared defaults with the installed Ant Design tokens.

Use [the browser regression suite](../../e2e/visual-controls.spec.ts) to check the shared controls. Keep exceptions local and explain their purpose. A visual difference alone does not justify changing a public prop, callback order, keyboard interaction, validation, localization or persisted value.
