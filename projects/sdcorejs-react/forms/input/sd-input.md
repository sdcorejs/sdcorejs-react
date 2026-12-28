# SdInput

## Angular mapping

The reference is [Angular v19 forms/input](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/input). Its index exports the component and mask adapters. The behavior below comes from `input.component.ts`, the template and styles, `input-mask.ts`, their specs and `forms/models/src`.

| Angular contract | React control | Behavior to check |
| --- | --- | --- |
| `valueModel` alias `model`, `sdChange` | Controlled `model?: string \| null`, `onModelChange`, `onSdChange` | Parent writes are silent. A changed raw value emits both callbacks in order. Backspace can emit `''`. |
| `clearable`, `clear()`, `cleared` | Suffix button, ref, `onCleared` | Opt in with `clearable`. Only visible for nonempty editable optional values. Explicit clear emits `null`, `null`, then cleared. Empty clear is silent. |
| `sdFocus`, `sdFocusForceBlur`, `sdBlur`, `keyupEnter` | `onSdFocus()`, `onFocusForceBlur()`, `onSdBlur(model)`, `onKeyupEnter(model)` | Providing the force-blur handler blurs on focus. Unmasked edits trim before blur and Enter. `blurOnEnter` defaults to false. |
| `form`, `name`, `autoId` | Optional [form registry](../models/sd-form-control.md), native name and `data-autoid="forms-input-…"` | Registration follows the name and form. Passwords omit `data-value`. |
| `required`, `minlength`, `maxlength`, `mask`, `pattern` | Synchronous SD validation, Ant error status | Required comes first. Positive length limits validate the raw value without truncating it. A mask can limit display length. A pattern accepts a utils preset or regex source. `patternErrorMessage` overrides the translated message. |
| `inlineError`, `validator`, `hideInlineError` | Server message or custom validator, error below field or accessible tooltip | Errors appear when the raw control is touched or dirty. Those of `minlength`, `pattern` and a mask wait until the field is left or Enter is pressed, as the text may still become right. A character that the mask refuses, `maxlength`, `inlineError` and `validator` do not wait. Synchronous failures skip custom validation. Async results for obsolete models are ignored. |
| `label`, `labelPlacement`, `floatLabel`, `helperText`, `placeholder` | Native label, stable hint and error IDs | The label stays above the editor. Only the explicit placeholder appears inside an ordinary field. Legacy placement and float flags have no visual effect. Error replaces hint. |
| `type`, `inputmode`, `autocomplete` | Native attributes on Ant Input | Defaults to text. Mask uses text and its own keyboard hint. Type alone adds no SD pattern. |
| `size`, `appearance` | Ant small, middle or large and outlined or filled variants | Defaults to `md`, `outline`. |
| `readonly`, `disabled`, `viewed` | Read-only editor, disabled editor, static text or borderless inline editor | Read-only remains focusable. Disabled excludes validation. Disabled inline becomes static. |
| `sdSuffixDef`, `sdViewDef`, `hyperlink` | `suffix`, `renderView`, `hyperlink` | Static view formats the current value. Inline keeps the suffix. |

## Attribute transforms

The field declarations in [input.component.ts](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/input/src/input.component.ts#L240-L260) apply transforms before rendering, registration and validation.

| Angular input | React mapping | Observable result |
| --- | --- | --- |
| disabled, readonly, required, clearable, hideInlineError, blurOnEnter | Use booleans, empty strings, the strings `true` or `false`, or null | Bare attributes and empty strings enable. Omission, null, false and the literal string `false` disable. JSX types restrict strings to these forms. |
| minlength, maxlength | A number, numeric string or null | Convert once with Number. Null or omission removes a limit. Empty string becomes zero. A nonnumeric string produces the diagnostic attribute `NaN` and sets no effective limit. |
| id, autoId | Native editor ID and ref properties | React creates a stable default ID. The ref exposes the prefixed automation ID. Both editor modes use that same prefixed value on the native input. |

For example, `<SdInput label="Code" minlength="03" maxlength="06" clearable="" readonly="false" />` accepts edits, validates between three and six code units and displays the numeric counter. Both the counter and validation use the unformatted value. See [tests](src/input.component.spec.tsx) for live changes.

## Usage

```tsx
import { useRef, useState } from 'react';
import { SdInput, type SdInputRef, useSdForm } from '@sdcorejs/react';

export function Contact() {
  const form = useSdForm();
  const phone = useRef<SdInputRef>(null);
  const [value, setValue] = useState<string | null>(null);
  return (
    <form noValidate onReset={() => { setValue(null); form.reset(); }}>
      <SdInput ref={phone} form={form} name="phone" label="Phone"
        mask="VN_PHONE" autocomplete="tel" helperText="Enter ten digits"
        model={value} onModelChange={setValue} clearable />
      <button type="button" onClick={() => form.markAllAsTouched()}>Check</button>
      <button type="reset">Reset</button>
    </form>
  );
}
```

Provide a label or an `aria-label` for icon-only layouts. To let Ant Form own the model, configure its item with `valuePropName="model"`, `trigger="onModelChange"` and an identity `getValueFromEvent`. Choose a single source of validation messages. For native form submission a masked editor contains display text. Read `form.value` for raw values.

## Masks and refs

Use `VN_PHONE`, `VN_ID`, `VN_TAX_CODE`, `BANK_ACCOUNT` or `BUSINESS_CODE`. Build a custom mask with `sdCreateInputMask('AA-####')`. Tokens `#`, `A`, `*` require a digit, ASCII letter or alphanumeric character respectively. Tokens `9`, `a`, `?` are optional. Other characters are display literals. A custom adapter supplies `format` and `parse` with raw value, display, status and selection offsets.

The ref exposes `focus()` with a scoped 100 ms timer, `isFocused`, `blur()`, `clear(event?)`, `enterInlineEdit()`, `reValidate()`, `getCurrentLength()`, `isMaxlengthExceeded()` and the current `formControl` snapshot.

| Reference | React ref | Behavior |
| --- | --- | --- |
| [focus and blur](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/input/src/input.component.ts#L599-L645) | `isFocused` | Read live native focus in regular and inline modes. During the 100 ms focus delay Angular sets an intent flag immediately. React reports focus once the browser moves it. Blur cancels a pending request. |
| [clear](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/input/src/input.component.ts#L563-L588) | `clear(event?)` | Stop propagation even on a no-op. Accept either a DOM event or a React event. A nonempty editable field sends a single null followed by the change and clear notifications. |

## React differences and open scope

The model remains a string for `type="number"`. Use `null` for the standard clear action and omit the initial value for pristine undefined. The caller updates the model and owns resets. React IDs replace random UUIDs for hydration. Labels and Ant variants use the current theme. The clear action is keyboard reachable and translated. A programmatic clear can empty a required editor. Disabled, read-only and static controls reject edits. Static passwords are concealed. Angular Material geometry, projected template references and full Angular FormGroup interoperability remain outside this implementation.

See `src/input.component.spec.tsx` and `src/input-mask.spec.ts` for interaction and adapter coverage.

When autocomplete is omitted or empty, the input uses the valid HTML hint `off`. The v19 fallback uses a generated ID. That value is not an HTML autocomplete token and triggers axe's autocomplete-valid rule.

## Raw and displayed values

The [v19 active control](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/input/src/input.component.ts#L341-L343) binds a mask to a separate display control. The ref and registered field report the raw control. The [keyboard and blur handlers](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/input/src/input.component.ts#L590-L620) normalize unmasked text.

| Interaction | Raw form state | Events |
| --- | --- | --- |
| Leave an unmasked editor or press Enter | Trim whitespace without changing the existing dirty flag. Blur marks touched. | A changed value sends the two model notifications before Enter or blur. A synchronous blur from the Enter handler sees the same normalized value once. |
| Leave a masked editor | Only the display control was blurred. Preserve the raw touched flag. Changing the raw value sets dirty, which can reveal errors. | onSdBlur receives the raw model. |
| Validate on submit | Call form.markAllAsTouched() to reveal errors even on untouched masked fields. | No model event. |

An untouched masked field can therefore be invalid without showing a message on blur. Test form.valid on submission. Use the form reset method to clear interaction flags and update the controlled model separately.

## Conditions

Pass an ordered array of `operators`, a controlled `operator` and `onOperatorChange`. A single entry synchronizes once without a trigger. With multiple choices, Alt + Down opens the [condition menu](../../components/operator/sd-operator.md). A change to NULL or NOT_NULL clears an existing value after the operator callback, locks the editor and leaves focus on the trigger. Other choices preserve text. Clear only changes the text model.

The [v19 no-data handler](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/input/src/input.component.ts#L182-L209) separates a field lock from the disabled prop. See the [input template](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/input/src/input.component.html#L28-L54) for inline rendering.

| Action | Model and form | Focus and automation |
| --- | --- | --- |
| Parent replaces the model with a locked condition | Preserve the supplied text silently. Skip validation and registration in form.value. | The editor stays disabled. The condition stays available. |
| Explicit NULL or NOT_NULL choice | Notify the changed operator first. If text exists, mark dirty, send null to both model callbacks and call onCleared once. An empty input stays silent. | Focus the condition. Its automation ID appends `-operator` to the prefixed field ID. |
| Choose a text condition again | Re-enable validation and submission. Keep the model. | Restore focus to the active editor. |
| Disabled or read-only owner | Block edits, including clear by ref. | Disabled inline becomes static. Read-only conditions are descriptive. |

React keeps the condition trigger in inline mode so keyboard users can leave a locked state. The v19 inline branch projects the suffix and omits the condition chip. Both input modes now use `forms-input-<autoId>` and the condition uses `forms-input-<autoId>-operator`. Update tests that looked for an unprefixed inline or condition ID. Try the inline toggle on `/#operator`.

## Mask compatibility

In the `/#input` playground, select a preset from the mask selector. The helper shows the raw value. Change a middle digit to check how the formatted selection follows the edit. Try a tax code with ten digits and then add the optional three-digit branch.

```tsx
import { sdCreateInputMask } from '@sdcorejs/react/forms/input';

const registration = sdCreateInputMask('LL-####', {
  tokens: { L: { pattern: /[a-z]/i, transform: c => c.toUpperCase() } }
});
const entry = registration.parse('ab-1234', 1, 5);
// entry.raw is 'AB1234', entry.display is 'AB-1234' and selection spans offsets 1 through 5.
```

Mask slots and selection offsets count UTF-16 code units. A character outside the basic multilingual plane can occupy two slots. Use a custom adapter if a field counts grapheme clusters. A parent update or a different mask cancels a pending composition. Keep custom adapter identity stable during an edit.

[Direct comparison](../../../../scripts/parity/README.md) at `81176b46ae4ce4642163adc8b62b9a67483c4be8` covers the five presets, the resolver, the factory and the associated public types. The React factory clones a caller's regular expression to protect its lastIndex. The resolver can be called without arguments. The component's controlled state and inline behavior are tracked separately.

## Inline editing

Set `viewed="inline"` to use the [native inline editor](../inline-text/sd-inline-text.md). The editor sizes to the current display. It preserves the suffix, mask selection, form registration and accessible label. In this mode the inline clear button empties the text to `''` before onCleared, as in Angular. The imperative clear() and the standard input clear button send `null`. A required field hides both clear buttons. Disabled inline fields render their static view.

Use `renderLabel(label)` for the static label and `renderView(value, display)` for the static value. They correspond to the Angular label and value templates. In edit mode the original string label stays associated with the native control. The `suffix` prop supplies the edit or inline accessory. Use `prefix` for an icon or a short fixed text before the value. It follows the condition trigger and also appears in inline mode. Angular has no prefix slot.

## Attribute audit

At 4aa403a an isolated Angular 19.2.21 TestBed mounted the v19 field, material input, validators, mask code and form connector. Label, icon, view, condition menu, inline editor and translation peers were isolated. An enabled sibling kept the reference form group active while the input was disabled. The React side mounted the built component with useSdForm and the Vietnamese provider.

The probe crossed ten model values including undefined, null, empty text, a surrogate pair, Vietnamese text with whitespace and numeric strings with 45 configurations. It compared the rendered value, raw and registered values, control validity, flags, type, placeholder, keyboard hint, automation values and ref lengths. Cases included the five mask presets, passwords, patterns, inactive limits, leading zeroes and both operator states. The 100 initial mismatches were resolved across all 450 comparisons. This audit covers initial state. [Interaction tests](src/input.component.spec.tsx) exercise flag changes, Enter, validation, clears and parent updates.

## Interaction audit

The same isolated field and built React package ran 232 action sequences. Each side was sampled independently to avoid one editor blurring the other. Eight model values were combined with eight configurations for each of three actions, clear, Enter followed by blur, and edit followed by blur. Another 40 cases covered five condition transitions. The Angular probe invoked the field handler after setting the operator. React exercised the menu. The [browser tests](../../../../e2e/showcase.spec.ts) exercise the real React interactions on both viewports.

Before the state fix, five whitespace-only normalizations marked a pristine control dirty and 48 masked blurs marked the raw model touched. All 232 sequences now agree on displayed, raw and registered values, dirty, touched, disabled, invalid and the observed model, change, cleared, operator, Enter and blur events. Separate [React regressions](src/input.component.spec.tsx) cover a focus change inside the Enter callback, programmatic validation and masked inline editing. The [mask comparison script](../../../../scripts/parity/compare-mask.mjs) also passed 68,419 comparisons. Its pinned mask source is unchanged at 4aa403a.
