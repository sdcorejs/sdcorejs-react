# SdCheckbox

## Contract matrix

[Angular v19 forms/checkbox](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/forms/checkbox) exports the control through its secondary index. This mapping follows `src/checkbox.component.ts`, its template, styles and specs.

| Angular | React | Behavior |
| --- | --- | --- |
| `model` defaults to undefined | `unknown`, displayed by truthiness | Ant Checkbox emits a boolean through `onModelChange` then `onSdChange`. False and zero are nonempty. |
| `inlineError` | Optional string, null clears | The error blocks submission immediately and appears after touch. No built-in required rule. |
| `viewed`, `disabled` | Edit by default | Inline stays interactive unless disabled. Static text uses the checked or unchecked translation. |
| `size`, `color`, `label` | Ant tokens, native label | Defaults to md and primary. Space toggles the focused checkbox. |
| `form`, `name`, `autoId` | [Form registry](../models/sd-form-control.md) and `data-autoid="forms-checkbox-…"` | Register on mount, release on name change or unmount. Disabled controls are excluded from submission. |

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
