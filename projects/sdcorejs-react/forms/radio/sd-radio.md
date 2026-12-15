# SdRadio

## Contract matrix

[Angular v19 forms/radio](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/forms/radio) exports the control through its secondary index. This mapping follows `src/radio.component.ts`, its template, styles and specs.

| Angular | React | Behavior |
| --- | --- | --- |
| `items`, `valueField`, `displayField` | Readonly objects and two required field names | Null or missing items give an empty Ant Radio.Group. Supply unique primitive keys and text labels. |
| `model` | Optional number, string, boolean or null | Select by strict equality. Emit `onModelChange`, `onSdChange`, then `onSdSelection({ value, item })`. Selection payload and viewed text use the first matching string representation. |
| `label`, `placeholder`, `display`, `color` | React node label, accessible fallback, row or column, SD accent | Row and primary by default. Native arrow navigation follows the group. |
| `required`, `inlineError` | Required has priority | A touched group describes the visible error. A dirty invalid group already has invalid semantics. False and zero are valid. |
| `viewed`, `disabled`, `hyperlink` | Static text or link, editable inline unless disabled | Fallback is the placeholder or `EMPTY_STR`. Safe external HTTP links open with opener protection. |
| `sdLabelDef`, `sdSuffixDef`, `reValidate()` | `label` and `suffix` nodes, ref method | Suffix appears in edit mode. Revalidation is silent. |
| `form`, `name`, `autoId` | [Form registry](../models/sd-form-control.md) and `data-autoid="forms-radio-…"` | Register on mount, release on name change or unmount. Disabled controls are excluded from submission. |

## Usage

Import from `@sdcorejs/react/forms/radio` and keep the model in the parent component.

```tsx
const [level, setLevel] = useState<SdRadioValue>();
return <SdRadio label="Priority" valueField="id" displayField="title"
  items={[{ id: 0, title: 'Normal' }, { id: 1, title: 'Urgent' }]}
  model={level} onModelChange={setLevel} required />;
```

## React differences and limitations

Parent updates are silent. A user change marks the field dirty. Blur marks it touched. Reset interaction flags with `form.reset()` and restore the model in the same handler. The ref exposes the current `formControl` snapshot. React IDs replace random UUIDs.

The Angular class queries `sdViewDef` but its template never renders it. Native navigation handles relative links. Unsupported schemes fall back to plain text. Ant draws the radio indicator.

See [interaction tests](src/radio.component.spec.tsx).
