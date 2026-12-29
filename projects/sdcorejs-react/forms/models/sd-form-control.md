# Controlled form state

## Angular mapping

| v19 source under `forms/models/src` | React equivalent | Rule |
| --- | --- | --- |
| `sd-form-control-connector.ts` | `useSdForm()`, `useSdFormControl()` | Register by name on commit. Rebinding and unmount release the same control. The last mounted duplicate owns the name until it unregisters. |
| `sd-form-control.model.ts`, `form-control-state.ts` | `SdFormControl<T>` snapshot | Blur sets touched on the active control. A [masked input](../input/sd-input.md#raw-and-displayed-values) separates display blur from the raw model. An edit sets dirty. Error visibility requires either flag. An error of [unfinished text](#unfinished-text) waits until the field is left. |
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

### Unfinished text

A field that writes text before it has a value can pass two more options to `useSdFormControl`:

- `unfinished`: the text is no value yet, such as `08:` or `12/`. `form.invalid` is true at once, and the message shows after `markAsTouched()`, so when the field is left, after Enter, or when the form is submitted. Typing on hides it again.
- `onReset`: `form.reset()` calls it. Drop the text here, since the model never knew it.

The date range, time and text fields of the library do both. `SdDate` and `SdDatetime` read their text when the field is left, so they only need `onReset`. `minlength`, `pattern` and a mask count as unfinished text. A text over `maxlength`, a character that a mask refuses, an `inlineError` and the message of a `validator` show at once.

## Temporal value transforms

The date-only and instant helpers are adapted from Angular v19 [sd-temporal-transform](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/models/src/sd-temporal-transform.ts). ISOString and UTCString select committed output serialization. Unusable dates return null. Date-only ISO text is parsed in local calendar time. Offset-bearing timestamps represent instants. React checks for an own property when validating a strategy so inherited object method names cannot be used as transforms. Keep ɵ parsing details private.

## Shared form models

Angular [models entry](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/models/index.ts) at the inventory revision. Source paths below are relative to [forms/models/src](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/models/src). Use the root package, `@sdcorejs/react/forms` or `@sdcorejs/react/forms/models`.

| Source | React public contract | Observable checks |
| --- | --- | --- |
| form-control-state.ts | SdFormControlSnapshot and sdFormControlState read one control at call time. A component can call the helper on each render. | Missing control returns undefined and three false flags. Preserve zero, false and null. Invalid becomes visible only after touch or edit. Raw invalid remains available for submission. |
| sd-viewed.ts | SdViewed, SdViewedInput, sdViewedTransform, SdViewedInlineApi and sdViewedInline use ordinary values and a callback. | A bare prop is static. Only an enabled inline field can invoke its opener. Disabling a regular editor keeps it in edit layout. |
| sd-label-placement.ts and sd-form.configuration.ts | SdLabelPlacement places a label. ISdFormConfiguration sets the appearance of the fields in a form. | React keeps linked labels above ordinary editors and leaves placeholders independent. It has no SdLabelPlacement. The field takes precedence over the form for outline or fill. |
| sd-custom-validator.model.ts | SdCustomValidator, HandleSdCustomValidator and SdInlineErrorValidator accept a typed value callback or a minimal control. | Preserve zero. Coerce other falsy values to null before custom validation. Success yields null. Keep inline and custom error keys distinct. Direct rejections reach the caller. The React hook translates failures and discards stale work. |
| sd-search.model.ts and sd-selection-data.model.ts | SdSearch, SdSearchReq and SdSelectionData also remain available from forms/select. | SEARCH or VALUE requests can carry search fields and typed keys. Retain the React boolean key extension and nullable selections. Both import paths must agree. |

The snapshot and inline helpers accept the current values in place of Angular signals. Read the snapshot again when the field changes. A registry read in a handler reflects the last committed render. It does not subscribe a parent to changes. A no-data condition only locks value entry, so the condition menu remains usable in an inline editor.

### Read a snapshot

```tsx
import { sdFormControlState, type SdForm } from '@sdcorejs/react/forms/models';

function review(form: SdForm) {
  const state = sdFormControlState(form.get('confirmed'));
  return { canSubmit: form.valid, showError: state.invalid, checked: state.value === true };
}
```

On `/#checkbox`, use **Đọc trạng thái** before and after **Kiểm tra**. Press **Đặt lại xác nhận** to restore the parent value and clear interaction flags. Registration cleanup is idempotent. A displaced field becomes visible again when the newer owner unmounts, even when the two owners share the same reader.

### Comparison cases

The v19 model functions were loaded in a separate Angular 19.2.21 TestBed and compared with the built React entry. All 239 state reads matched using a real Angular FormControl and its event stream. The checks varied 14 values, disabled, invalid, dirty and touched, and detached the control between values. All 84 sync and async validator cases matched on callback input and returned errors. The 18 view cases checked six input values with enabled, disabled and omitted disabled flags, including the opener call count.

[Model tests](src/models.spec.ts) also cover duplicate cleanup, old validator results and static typing. [Registry tests](src/registration.spec.tsx) exercise submit, reset and StrictMode. The packaged consumer checks that all three runtime entry points resolve the same functions. Search requests keep the React union of string, number and boolean keys so existing callbacks can resolve typed values.

## Temporal and registration checks

The [v19 temporal source](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/models/src/sd-temporal-transform.ts) and the [connector tests](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/models/src/sd-form-control-connector.spec.ts) define the observable cases.

| Area | Expected result |
| --- | --- |
| ISOString and UTCString | Serialize valid dates with native methods. UTCString has second precision. Return null when the date or strategy cannot be used. Guard untyped strategy names with the same own-key check as sdIsTemporalValueTransform. |
| Local calendar day | Parse a date-only wire value as a local date. Compute local start of day from calendar parts without mutating the caller's Date. |
| Transformed instant | Explicit offsets, Z and UTC carry an instant. Keep an unzoned clock out of the internal instant path so a configured zone can interpret it once. |
| Parent replacement | Rebind to the new form and name. Restore displaced entries, preserve control interaction flags and ignore late cleanup. Disabled entries stay registered and excluded. Readonly and static controls participate. |
| Validator priority | Keep required and inline messages distinct. A failing synchronous rule suppresses asynchronous work, which restarts when applicable. |

## Model review scope

P03-019 covers 39 tracked names at `4aa403a16790db3d544f3b005d49a7f01788a25b`. The verified React contracts include 22 symbols across control state, forms, validation, placement, selection, viewing and temporal conversion. [Registration](src/registration.spec.tsx), [validation](src/form-control.spec.tsx), [state](src/models.spec.ts) and [temporal tests](src/sd-temporal-transform.spec.ts) pin the observable behavior. The [manifest](../../../../docs/parity/angular-baseline.json) records the decision for each symbol.

In React, `SdFormControl<T>` describes the current field value and its interaction methods. Obtain one through `useSdFormControl`, a field ref or a registered form. Use a controlled model for programmatic writes. The Angular class constructor, mutable FormGroup calls, notification subjects, Angular event options and injection lifecycle have no public React equivalents. Duplicate names restore the prior owner on cleanup. Each release targets one registration.

The 17 entries below carry the Angular-only status. The internal entries have a leading ɵ in the Angular source. React keeps corresponding implementation details private.

| Angular source | Symbols | React decision |
| --- | ---: | --- |
| sd-form.configuration.ts | 1 | SD_FORM_CONFIGURATION is a DI token. Pass appearance to useSdForm or the field. |
| sd-strict-date-adapter.ts | 2 | The Material subclass and provider stay with Material. React uses the [input parser](../date/src/date-input.util.ts) and the date-time service for the configured calendar day. |
| sd-form-control-connector.ts | 6 | The Angular parent, FormGroup coercion, connector options, state, object and factory use Angular controls. The [registry](src/form-control.ts) handles name changes, registration ownership and teardown. |
| sd-model-facing-control.ts | 3 | Options, synchronization object and factory are internal. Temporal editors expose their display state through a ref and register the committed representation separately. |
| sd-timer-scope.ts | 2 | The scheduler contract and factory rely on DestroyRef. React components own their delayed work and clean it up when unmounted. |
| sd-calendar-day.ts | 2 | The zone shape and day normalizer are implementation details shared through the [date adapter](../date/src/date-adapter.ts) by dates and calendar chips. |
| sd-temporal-transform.ts | 1 | The instant-only parser stays private. A clock without an explicit offset is interpreted by the configured service. |

### Temporal evidence

Compared the v19 functions against the public React build and the private instant helper in four host zones. UTC, America/Los_Angeles, Asia/Ho_Chi_Minh and Pacific/Kiritimati each passed 20,555 comparisons. They covered the two declared strategies, local starts of day, ISO, UTC, offsets, malformed text, clock changes and dates from 1970 to 2038. Each zone also passed 21 focused tests.

React only dispatches a declared strategy. Calling the serializer with an unsupported name returns null even for untyped JavaScript. This deliberately extends the own-key guard to serialization. An ISO string with only a date uses local midnight. The low-level wire parser keeps the native Date normalization of the reference, including overflow in some numeric fields. Use the editor's strict calendar input checks for typed dates. The serialized UTC form drops milliseconds.
