# SdCheckbox

## Contract matrix

[Angular v19 forms/checkbox](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/checkbox) exports the control through its secondary index. This mapping follows `src/checkbox.component.ts`, its template, styles and specs.

| Angular | React | Behavior |
| --- | --- | --- |
| `model` defaults to undefined | `unknown`, displayed by truthiness | Ant Checkbox emits a boolean through `onModelChange` then `onSdChange`. False and zero are nonempty. |
| `inlineError` | Optional string, null clears | The error blocks submission immediately and appears after touch. No built-in required rule. |
| `viewed`, `disabled` | Edit by default | Inline stays interactive unless disabled. Static text uses the checked or unchecked translation. |
| `size`, `color`, `label` | Ant tokens, native label | Defaults to md and primary. Space toggles the focused checkbox. |
| `form`, `name`, `autoId` | [Form registry](../models/sd-form-control.md) and `data-autoid="forms-checkbox-…"` | Register on mount, release on name change or unmount. Disabled controls are excluded from submission. |

The source class and `checkbox-size.spec.ts` take precedence over the older Angular guide's two-color example. The component uses the six `Color` values in `@sdcorejs/utils/models`. Null selects primary.

| Boundary | Expected React behavior |
| --- | --- |
| Disabled attribute | Bare JSX, an empty string and true disable the field. False, the string "false" and nullish inputs leave it enabled. Disabled inline mode uses the translated view. |
| Sizes | Small, medium and large use 14, 16 and 20 px squares with a 4 px corner radius and the Ant label gap of 8 px. Angular uses 14, 18 and 22 px. Minimum target heights follow the SD control scale of 28, 36 and 44 px. A coarse pointer has a 44 px minimum. |
| Name or form changes | Unregister the previous name. Preserve dirty and touched state across a size, color or form change. Keep external writes silent. |
| Ref | Read the generated `id`, prefixed `autoId`, `isViewed` and the current form snapshot. The interactive input exposes the three QA attributes for disabled state, emptiness and serialized value. |

## Usage

Import from `@sdcorejs/react/forms/checkbox` and keep the model in the parent component.

```tsx
const [accepted, setAccepted] = useState(false);
return <SdCheckbox label="Accept terms" model={accepted}
  onModelChange={value => setAccepted(Boolean(value))}
  inlineError={accepted ? null : 'Please accept the terms'} />;
```

## React differences and limitations

Parent updates are silent. A user change marks the field dirty. Blur marks it touched. Reset interaction flags with `form.reset()` and restore the model in the same handler. The ref exposes the current `formControl` snapshot. React IDs replace random UUIDs.

Use `aria-label` when omitting the visible label. Ant renders the check mark and focus indicator. Precise Material geometry is outside this adapter.

See [interaction tests](src/checkbox.component.spec.tsx).

## Reference checks

A separate Angular 19.2.21 TestBed compiled the pinned checkbox, its template, the actual connector, state, viewed, validator and data helpers, and Material 19.2.19. The isolated harness supplied a two-key Vietnamese translation pipe. It compared the Angular host with the built React server output across 1,440 combinations. The inputs covered ten values including false, zero, a list and an object, six disabled inputs, four display modes, three sizes and two label and identifier choices. Colors rotated through the six tokens and a null fallback. The checks compared size and color, native checked and disabled states, visible text and four automation attributes.

On silent parent writes, 231 of those Angular transitions needed a touch and untouch event to refresh cached QA attributes. The comparison observed that delay separately and used the refreshed Angular snapshot. React derives the attributes directly from the current props. After the disabled coercion fix, all 1,440 synchronized snapshots agreed. A separate reference interaction verified callback order, dirty state, error visibility, renaming and cleanup.

The [React tests](src/checkbox.component.spec.tsx) check immediate parent updates, validation, form changes and live language switching in all five locales. The [Chromium tests](../../../../e2e/showcase.spec.ts) measure square dimensions, corner radii, text gaps, minimum hit heights and the default success color. They exercise touch, label clicks, Space and error recovery. Try “Xác nhận thông tin” on `/#checkbox`.
