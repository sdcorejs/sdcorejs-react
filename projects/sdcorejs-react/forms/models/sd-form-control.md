# Controlled form state

## Angular mapping

| v19 source under `forms/models/src` | React equivalent | Rule |
| --- | --- | --- |
| `sd-form-control-connector.ts` | `useSdForm()`, `useSdFormControl()` | Register by name on commit. Rebinding and unmount release the same control. The last mounted duplicate owns the name until it unregisters. |
| `sd-form-control.model.ts`, `form-control-state.ts` | `SdFormControl<T>` snapshot | Blur sets touched on the active control. A [masked input](../input/sd-input.md#raw-and-displayed-values) separates display blur from the raw model. An edit sets dirty. Error visibility requires either flag. |
| `sd-viewed.ts` | `SdViewed`, `sdViewedTransform`, `isInline`, `isViewed` | Default edit. Disabled inline becomes static. |
| `sd-custom-validator.model.ts` | `SdCustomValidator<T>` | Return a string or promise. An empty string means success. Falsy values except numeric zero become null for the validator. |
| `sd-form.configuration.ts` | `ISdFormConfiguration` | Supply the appearance via the form or override it on an input. |

## Example

```tsx
const form = useSdForm({ appearance: 'fill' });
const [email, setEmail] = useState<string | null>(null);
return (
  <form noValidate onSubmit={event => {
    event.preventDefault();
    form.markAllAsTouched();
    if (form.valid) save(form.value);
  }} onReset={() => { setEmail(null); form.reset(); }}>
    <SdInput form={form} name="email" label="Email" model={email}
      onModelChange={setEmail} pattern="EMAIL" required />
    <button type="submit">Save</button>
    <button type="reset">Reset</button>
  </form>
);
```

## Lifecycle

Read `form.get(name)`, `form.value`, `form.valid`, `form.invalid` and `form.pending` in event handlers. These are snapshots of committed fields. They do not subscribe the parent to every keystroke. Disabled fields stay registered but are excluded from the value. Read-only and static fields participate in validation. Pending validation prevents a valid submission.

`form.reset()` resets touched and dirty flags. Restore controlled models in the parent in the same event. Parent writes never emit SD changes. The hook also accepts `empty`, `requiredMessage` and `validationError` for control-specific rules. A synchronous failure suppresses the custom validator. Rejections produce a localized error and late promises cannot overwrite newer results. Keep validator identity stable for expensive remote checks.

This adapter covers the React lifecycle for controlled fields. Angular signals, RxJS subscriptions, NgForm wrappers, programmatic patching of parent models and date adapter utilities have separate contracts. See `src/form-control.spec.tsx`.

## Temporal value transforms

The date-only and instant helpers are adapted from Angular v19 [sd-temporal-transform](https://github.com/sdcorejs/sdcorejs-angular/blob/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/forms/models/src/sd-temporal-transform.ts). ISOString and UTCString select committed output serialization. Unusable dates return null. Date-only ISO text is parsed in local calendar time. Offset-bearing timestamps represent instants. React checks for an own property when validating a strategy so inherited object method names cannot be used as transforms. Keep ɵ parsing details private.
