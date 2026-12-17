# SdSwitch

## Contract matrix

[Angular v19 forms/switch](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/switch) exports the control through its secondary index. This mapping follows `src/switch.component.ts`, its template, styles and specs.

| Angular | React | Behavior |
| --- | --- | --- |
| `model` | Optional nullable boolean, omitted defaults to false | Write null or undefined explicitly for an empty control. Ant Switch emits a boolean via `onModelChange` then `onSdChange`. |
| `required`, `hideInlineError` | Both default to false | False is valid. Missing values show the shared input error after touch or edit. Hiding the message preserves invalid status. |
| `viewed`, `disabled` | Edit by default | Disabled inline and static modes show translated on or off text. |
| `label`, `color`, `size` | Label linked to switch, Ant theme | Primary and md by default. Track sizes are 28 × 16, 36 × 20 and 44 × 24. |
| `form`, `name`, `autoId` | [Form registry](../models/sd-form-control.md) and `data-autoid="forms-switch-…"` | Register on mount, release on name change or unmount. Disabled controls are excluded from submission. |

## Usage

Import from `@sdcorejs/react/forms/switch` and keep the model in the parent component.

```tsx
const [alerts, setAlerts] = useState<boolean | null | undefined>(null);
return <SdSwitch label="Alerts" required model={alerts} onModelChange={setAlerts} />;
```

## React differences and limitations

Parent updates are silent. A user change marks the field dirty. Blur marks it touched. Reset interaction flags with `form.reset()` and restore the model in the same handler. The ref exposes the current `formControl` snapshot. React IDs replace random UUIDs.

Use `aria-label` for a compact unlabeled switch. Ant supplies its own handle animation. Explicitly choose `size="sm"` in compact table cells until table integration is available. The ref exposes `connectorState`, `errorMessage` and `visibleErrorMessage` as committed values.

See [interaction tests](src/switch.component.spec.tsx).

## Source review

Compared property by property with Angular `4aa403a16790db3d544f3b005d49a7f01788a25b` on 2026-12-17. `disabled`, `required` and `hideInlineError` accept an empty string and text such as `"false"`, like an HTML attribute.

The [attribute contract tests](../models/src/field-contract.spec.tsx) cover these points. The control has not been run side by side with Angular at this revision.
