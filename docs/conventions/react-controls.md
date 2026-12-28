# React controls and Angular parity

Match the layout, API and behavior of the Angular v19 reference. Ant Design supplies the mechanics of React controls. The SD visual language below supplies their appearance. Compare task flow, grouping, content order and responsive behavior across frameworks. Pixel matching an Angular screenshot is outside the acceptance criteria.

| Contract | React presentation | Check in the running showcase |
| --- | --- | --- |
| Field names, required state, validation and focus | One linked label above each ordinary editor. Explicit placeholders stay inside. Legacy `labelPlacement` and `floatLabel` are accepted for compatibility. Compact inline editors retain an accessible name. | Click the label, Tab, type, clear and blur. Check empty, filled and invalid fields for overlap or movement. |
| Button actions, type, color, size, loading and disabled | Use the SD heights, radius and solid, tint and ink roles for every color. Keep every icon inside the hit target. | Check the default, hover, pointer down, keyboard focus, loading and disabled states, including icon-only and menu triggers. |
| Operators and table filters | Keep operator, arrow, value and clear action distinct. Give the focused editor one indicator around its control. | Open, choose, type, clear and Tab through adjacent controls. Check long Vietnamese text and narrow columns. Inspect tooltip contrast and label visibility while the tooltip is open. |
| Modal and drawer dismissal, title and content | Align the close action to the trailing edge. Use the Ant header without an added accent rule. | Open with the keyboard, dismiss by close and Escape, and check focus returns to the trigger. |

Use `sdcorejs-design` when planning and `sdcorejs-review` after implementation. Inspect screenshots of real interactions at desktop and phone widths in light and dark themes. Reopen affected routes after fixes. Record exact routes, states, browser, checks and limitations in the execution checkpoint. Automated geometry and accessibility checks complement human inspection.

Three rules for every component:

- A component that needs a name of its own for assistive technology takes `aria-label`, through `ariaName` of `core/aria-name.ts`. TypeScript accepts any attribute with a hyphen in JSX, so a component that ignores it gives no warning. [The naming test](../../projects/sdcorejs-react/core/aria-name.spec.tsx) lists them all. Add new ones there.
- Text that may still become a value is no error while the user types. Pass `unfinished` to `useSdFormControl`, and `onReset` when the field keeps text that the model does not know. See [unfinished text](../../projects/sdcorejs-react/forms/models/sd-form-control.md#unfinished-text).
- Cut a line of text with `overflow-x: clip` and leave `overflow-y` visible. `overflow: hidden` on a line of 16 or 20 px cuts the marks of "Ế" and "Ổ".

## Visual language

The product owner approved this direction on 2026-12-16. It is an explicit override of the Ant Design defaults. [The theme tokens](../../projects/sdcorejs-react/assets/theme.ts) hold the values and [the provider tests](../../projects/sdcorejs-react/core/provider.spec.tsx) check them.

| Role | Rule |
| --- | --- |
| Type | IBM Plex Sans when the application loads it, then the system stack. The package does not bundle a font. Body 14/20 regular, labels and column headers 13/20 medium, section titles 16 semibold. |
| Color | Deep blue for actions and selection. Status uses an ink on its own tint, with a brighter dot as a second cue. Text stays at 4.5:1 and control borders at 3:1 against the surface. |
| Shape | Radius 4 for check marks, 6 for chips, badges and menu items, 8 for buttons, editors and menus, 12 for cards and dialogs. |
| Elevation | Three shadows: resting actions, popups and dialogs. Panels on the page use a border. |
| Focus | One 2 px primary outline with a 2 px gap on buttons and choices. A text editor shows its edge in the primary color inside a soft 3 px ring instead. An invalid editor keeps its error edge, and its error ring deepens while it has focus. Use an inset outline inside a clipped or scrolling list. |
| Icons | Use an icon for sort, paging and menu direction. Do not use a text glyph, because the platform font can draw it as an emoji. |
| Popups | Anchor a menu or picker to the start edge of its trigger and render it in the top layer or the body, so an ancestor with `overflow: hidden` cannot clip it. |

## Sizing and contrast

For a new port, compare the SD control with the same control in the running showcase. Check the computed font family as well as weight and color. Compare the control bounds before and after typing. Check validation, clear actions, and pointer and keyboard focus separately.

| Property | React default | Reason |
| --- | --- | --- |
| Single-line controls | Small, medium and large are 28, 36 and 44 px. Use a minimum of 44 px for touch fields and standalone actions. | Preserve the named sizes and allow larger content or an explicit theme override. |
| Form labels | 13 px medium text, 20 px line height and a 6 px gap. | The label leads the value without competing with it. A required mark uses the error color. Helpers remain secondary. |
| Adjacent actions | Buttons and editors share the medium default. Align their bottom edges and wrap the action on narrow screens. | Centering against the full area including the caption puts the button too high. Pass `size="sm"` inside dense rows, chips and panels. |
| Affixes | Keep picker icons visible. Reserve vertical room inside the control for clear and picker actions. | Typing and clearing preserve the height. When Tab reaches an action, it receives the only focus outline. An invalid field retains its error border. |
| Primary colors | Solid actions use white on the solid role in both modes. Dark text actions use the lighter accent. | Both pairs stay above 4.5:1 for small text. Applications can supply their own primary and contrast pair, which replaces the solid role too. |

Check the [record, booking and keyboard selection scenarios](../../e2e/ant-fields.spec.ts) against the built theme. For a filled selection, check the indicator against the selected background, including the first and last item in a scrolling group. The [provider tests](../../projects/sdcorejs-react/core/provider.spec.tsx) check the default palette, its contrast and the values passed to Ant Design.

Use [the browser regression suite](../../e2e/visual-controls.spec.ts) to check the shared controls. Keep exceptions local and explain their purpose. A visual difference alone does not justify changing a public prop, callback order, keyboard interaction, validation, localization or persisted value.

## Event names and icons

The product owner set these rules on 2026-12-21, before 1.0.0.

- An Angular output `(sdX)` becomes `onX`: `(sdCancel)` → `onCancel`, `(sdRetry)` → `onRetry`, `(sdClosed)` → `onClosed`, `(sdSelection)` → `onSelection`. `(modelChange)` stays `onModelChange`.
- The `Sd` prefix stays only where the plain name is a React DOM event that fires at another time: `onSdChange` (on commit, not on every keystroke), `onSdFocus`, `onSdBlur`, `onSdKeydown`, `onSdPaste`, `onSdCompositionStart` and `onSdCompositionEnd`.
- Icons are Lucide (`lucide-react`). Components draw them through `components/icon/src/lucide.tsx`, which keeps Ant Design's `anticon` class on the wrapper so Ant Design's icon spacing applies. A string icon name resolves through `glyph()`: Material names map to Lucide with the aliases of Angular `SdIcon` (`SD_DEFAULT_LUCIDE_ALIASES` at 085d4788d), Lucide names stay, an unknown name shows a question mark. `fontSet` still selects a Material font the application loads. Angular defaults to Material; React defaults to Lucide.
