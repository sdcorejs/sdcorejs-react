# SdSegmentedComponent

## Contract matrix

[Angular v19 forms/segmented](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/segmented) exports the control through its secondary index. This mapping follows `src/segmented.component.ts`, its template, styles and specs.

| Angular | React | Behavior |
| --- | --- | --- |
| `items`, `model` | Readonly `SdSegmentedItem<T>[]` and `SdSegmentedModel<T>` | Default empty list and null model. Require unique strings, finite numbers or booleans and nonblank labels. Compare with Object.is. |
| `option` | Single, horizontal, no stretch or clear by default | `allowEmpty` clears on repeated activation. `multiple` emits a fresh array ordered by items, then any missing values. |
| `modelChange`, `sdChange` | `onModelChange` then `onSdChange` | Both receive the same union of scalar, readonly array, null and undefined. An active single choice is silent during navigation. |
| `type`, `size`, `color` | Ant buttons in an overflow track | Defaults are light, md and primary. Fill and outline keep the same keyboard semantics. |
| `label`, `ariaLabel`, `sdSegmentedItemTemplate` | Visible label, accessible fallback, `renderItem({ $implicit, item, selected })` | Icon-only choices keep their label. Use noninteractive content inside choices. |
| `readonly`, `loading`, `disabled` | All block selection | Readonly stays focusable. Loading announces progress. Only disabled removes the registered value. |
| `required`, `inlineError`, `validator`, `reValidate()` | Shared registry and ref | Show inline errors before localized required errors on touch or edit. Pass one SD string validator or an ordered array. |
| Keyboard and scroll specs | Roving tab stop | Directional keys skip disabled options and wrap. Home and End jump. Horizontal arrows respect RTL. Multiple mode moves focus only. Space or Enter toggles. Scroll only the track to reveal the focused choice and its indicator. |
| `form`, `name`, `autoId` | [Form registry](../models/sd-form-control.md) and `data-autoid="forms-segmented-…"` | Register on mount, release on name change or unmount. Disabled controls are excluded from submission. |

## Usage

Import from `@sdcorejs/react/forms/segmented` and keep the model in the parent component.

```tsx
const [views, setViews] = useState<SdSegmentedModel<string>>([]);
return <SdSegmented label="Views" option={{ multiple: true }}
  items={[{ value: 'list', label: 'List' }, { value: 'map', label: 'Map' }]}
  model={views} onModelChange={setViews}
  renderItem={({ item, selected }) => selected ? '✓ ' + item.label : item.label} />;
```

## React differences and limitations

Parent updates are silent. A user change marks the field dirty. Blur marks it touched. Reset interaction flags with `form.reset()` and restore the model in the same handler. The ref exposes the current `formControl` snapshot. React IDs replace random UUIDs.

`SdSegmented` aliases `SdSegmentedComponent`. The render function replaces `SdSegmentedItemTemplateDirective`. Ant buttons support both radio and checkbox semantics. The caller owns all associated content. Custom validators receive the model and return an error string or promise, with an empty string for success. React shows their first error after interaction. Angular ValidatorFn objects are unsupported. Material ligatures need the matching font in the host. Use `renderItem` for Lucide or other icon sets until the shared icon renderer is available.

See [interaction tests](src/segmented.component.spec.tsx).

## Keyboard and track review

The [v19 scrolling tests](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/segmented/src/segmented.keyboard-scroll.spec.ts) establish the focus and scrolling behavior. React keeps the Ant height, regular text weight and a separate field label. The inset ring fits the compact track. A selected filled choice uses its contrast text color for the ring. If selection changes a custom item's width, the control reveals the focused item after rendering.

In the `#segmented` reporting example, tab to **Tháng 1**, press Right to skip the locked second month, then End. Focus moves to **Tháng 12** while January stays selected. Press Space, then Right. Both months remain selected and focus returns to January. The [browser tests](../../../../e2e/ant-fields.spec.ts) cover these transitions in both themes and at desktop and phone widths. Full form validation and icon rendering are separate review items.

## Source review

Compared property by property with Angular `4aa403a16790db3d544f3b005d49a7f01788a25b` on 2026-12-17. `disabled`, `readonly`, `required` and `loading` accept an empty string and text such as `"false"`, like an HTML attribute. Angular shows a missing required value at once. React waits until the field was edited or left.

The [attribute contract tests](../models/src/field-contract.spec.tsx) cover these points. The control has not been run side by side with Angular at this revision.
