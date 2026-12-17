# SdRadio

## Contract matrix

[Angular v19 forms/radio](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/radio) exports the control through its secondary index. This mapping follows `src/radio.component.ts`, its template, styles and specs.

| Angular | React | Behavior |
| --- | --- | --- |
| `items`, `valueField`, `displayField` | Readonly objects and two required field names | Null or missing items give an empty Ant Radio.Group. Supply unique primitive keys and text labels. |
| `model` | Optional number, string, boolean or null | Select by strict equality. Emit `onModelChange`, `onSdChange`, then `onSdSelection({ value, item })`. Selection payload and viewed text use the first matching string representation. |
| `label`, `placeholder`, `display`, `color` | React node label, accessible fallback, row or column, SD accent | Row and primary by default. Native arrow navigation follows the group. |
| — | `aria-label` | The name of the group for screen readers when the label is drawn elsewhere. |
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

## Field state review

Rechecked the [component](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/radio/src/radio.component.ts#L75-L190) and [template](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/radio/src/radio.component.html) at the current inventory.

| Source | React behavior | Check |
| --- | --- | --- |
| disabled and required | Convert boolean or bare attributes, null and the strings true and false before registration. | An empty attribute enables a flag. The literal false string disables it. A disabled inline group becomes static. |
| id, labelId, errorId, autoId and isViewed | The ref reports stable IDs and actual view state. The group and its description use these IDs. | Switching label or view does not replace the field identity. QA attributes follow current props. |
| visibleError, ariaInvalid | Only the touched group displays required or inline errors. Edited invalid values expose the invalid flag. | Moving focus between choices stays inside the group. Leaving the group touches the control. Disabled controls clear errors. |
| model, normalizedItems and viewedText | Editing compares primitive keys exactly. Static text and selection payload use the first string match. | Changing the list refreshes the matching label without emitting events. A selected zero or false passes required validation. |

## Selection comparison

Verified the documented mappings at `4aa403a16790db3d544f3b005d49a7f01788a25b`. An isolated Angular 19.2.21 TestBed mounted the v19 radio group with the Material radio controls, validators and form connector. Label and template peers, translations, empty text and link directives were isolated. React used the built package with a controlled parent.

The comparison covered 1,152 configurations with eight primitive or empty models, six inputs each for disabled and required, and four viewing modes. It captured initial and touched states and 576 attempts to select a choice, including disabled cases. The 2,880 snapshots agreed on the checked choices, registered and raw values, dirty and touched flags, validation, error kind, QA attributes and callback sequence.

Reading the Angular computed viewedText before an edit left the prior text cached in 288 snapshots after selection. Replacing the Angular item array with a copy refreshed the computation. All 2,880 snapshots then matched including the label. React derives the text from the current model even when items retain their identity. [State tests](src/radio.state.spec.tsx) pin that decision, the boolean transforms, stable IDs, error priority and group focus.

In the [browser tests](../../../../e2e/showcase.spec.ts) and `/#radio` example, press **Kiểm tra** with no schedule selected. Choose **Ngay khi có tin** and use the down arrow to select **Tạm dừng**. Lock and unlock the group. The false value stays selected and the static label updates without an extra event. The SD form uses the supplied name. Native radio grouping uses a unique per-instance ID so two groups with the same registration name do not change one another.
