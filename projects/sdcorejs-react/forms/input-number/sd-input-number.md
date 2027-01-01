# SdInputNumber

## Source contract

Compared with Angular `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`, `versions/v19/projects/sdcorejs-angular/forms/input-number/src/input-number.component.ts`, its template, component spec and paste spec. Verified for the contract and comparison scope below.

| Angular behavior | React mapping | Check |
| --- | --- | --- |
| `sd-input-number`, `model` alias | Controlled number, null when cleared, undefined pristine | Ant text input keeps incomplete decimal text |
| `format` inherited, `precision` 3 | ISO or Vietnamese grouping, numeric sign policy | Preserve zero, reject malformed input |
| Paste at selection | Prefer configured separators, accept either format, truncate fraction | No binary rounding or edits on rejection |
| Edit and clear | `onModelChange` then `onSdChange`, explicit clear ends with `onCleared` | No duplicate change on blur |
| Focus and Enter | `onSdFocus`, `onFocusForceBlur`, `onKeyupEnter` text, `onSdBlur` numeric | Blur on Enter opt-in |
| Form, min, max, required, validators | Preserve out-of-range values, linked validation error on touch | Disabled and readonly guard edits |

```tsx
import { SdInputNumber } from '@sdcorejs/react/forms/input-number';
import { useState } from 'react';

function Amount() {
  const [amount, setAmount] = useState<number | null>(1250.5);
  return <SdInputNumber label="Amount" format="1.234.567,89" precision={2}
    min={0} clearable model={amount} onModelChange={setAmount} />;
}
```

The model uses JavaScript number precision. The input suppresses repeated change notifications when only formatting changed. Use a supported grouping format and a nonnegative integer for precision. Paste truncates excess fractional digits without rounding. An ambiguous separator uses the configured format first.

## Typing separators

Both the comma and the point work, in every format, also from a numeric keypad. While a separator can still be read in two ways, the field shows it as the decimal one and decides with the next digits, as in Angular `f10b97102`.

| Typed or pasted | `1.234.567,89` | `1,234,567.89` |
| --- | --- | --- |
| `49.5` | 49.5 | 49.5 |
| `49,5` | 49.5 | 49.5 |
| `1.234` | 1234 | 1.234 |
| `1,234` | 1.234 | 1234 |
| `0.125` | 0.125 | 0.125 |
| `0,125` | 0.125 | 0.125 |
| `.5` or `,5` | 0.5 | 0.5 |

A separator followed by three digits is the only text with two readings. It takes the one of the format. After a zero it is always a decimal.

## Conditions

[Numeric field](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/input-number/src/input-number.component.ts#L172-L204) and [prefix template](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/input-number/src/input-number.component.html#L70-L82) at the inventory revision. Use the same [operator choices](../../components/operator/sd-operator.md) as text and date controls.

| Angular surface | React contract | Expected behavior |
| --- | --- | --- |
| operators, operator, operatorChange | Ordered choices, controlled operator and onOperatorChange | Zero choices leave the number editable. A single choice synchronizes once without a trigger. With several choices the prefix keeps the label raised. |
| NULL, NOT_NULL | An explicit no-data choice disables the numeric control and omits its form entry | A changed operator is reported first. Clearing a value including zero sends null to both callbacks then onCleared. No second clear when already empty. |
| Parent write under a lock | Display the new number without emitting events | Another explicit no-data choice can clear it. A comparison choice retains it and focuses the editor. |
| readonly, disabled, required, hideInlineError, blurOnEnter, clearable | The same flag conversions as SdInput | The string `false` disables an option. An empty string enables it. Readonly and explicit disablement block menu changes. Required hides the clear button. |
| clear(event?) | Respond to a programmatic request on an editable field | Stop event propagation, keep the operator, clear a present value and restore focus. |

The React condition menu also stays available during inline editing. This lets keyboard users exit the lock. The v19 inline template omits the chip. A disabled inline owner still renders a static value. An explicit condition change preserves the previous dirty flag of the numeric value. The React clear button and ref keep their established edit behavior and mark a changed field dirty. The original v19 clear method only writes the null model. Both paths send a single clear sequence.

```tsx
import { useState } from 'react';
import type { Operator } from '@sdcorejs/utils/models';
import { SdInputNumber } from '@sdcorejs/react/forms/input-number';

export function AmountCondition() {
  const [value, setValue] = useState<number | null>(0);
  const [operator, setOperator] = useState<Operator | undefined>('EQUAL');
  return <SdInputNumber label="Amount" model={value} onModelChange={setValue}
    operators={['EQUAL', 'GREATER_THAN', 'NULL', 'NOT_NULL']}
    operator={operator} onOperatorChange={setOperator} clearable />;
}
```

Try the numeric example on `/#operator`. Press Alt + Down on the condition, choose an empty filter and then switch back to equality. The menu uses the field automation ID followed by `-operator`.

## Condition comparison

At 4aa403a an Angular 19.2.21 TestBed mounted the v19 number field, material input and form connector. The menu, display pipe, inline peer, labels, icons, configuration and translations were isolated. The reference set the operator then invoked its choice handler. React selected the actual menu item. The matrix used eight transitions, eight starting values and both grouping formats. Examples included zero, null, undefined, signed decimals, a required field and a minimum bound.

The initial 60 differences all came from marking a numeric control dirty during a condition change. All 128 cases now match for displayed and registered values, raw control flags and the observed event sequence. [Regression tests](src/input-number.operator.spec.tsx) also cover a previously edited number and inline menu access. Browser tests exercise the operator page with keyboard and pointer.

## Keyboard, composition and refs

The [numeric pattern](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/input-number/src/input-number.component.ts#L323-L346), [input handlers](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/input-number/src/input-number.component.ts#L523-L665) and [paste cases](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/input-number/src/input-number-paste.spec.ts) define the comparison surface.

| Operation | Expected behavior |
| --- | --- |
| Type or replace part of a number | Evaluate the proposed text against the configured sign, grouping and fractional limit before inserting a printable key. Automatic grouping may shift when a digit is added. Preserve native navigation, shortcuts and composition. A character typed with AltGr or Option is checked like any other. |
| Paste | Ungroup the prefix and suffix, normalize either grouping format, then truncate excess fractional digits. A rejected paste keeps the selection and value. |
| Compose | Keep partial text local. Commit the final parse once. A change to the parent model, format, precision, sign or editability retires the draft. An obsolete composition end cannot overwrite a newer parent value. |
| Enter and blur | Enter reports the current display text. Blur reports the numeric model. A trailing separator is removed without a duplicate numeric change. |
| Validate | The QA invalid flag follows dirty or touched. The linked error and aria-invalid appear after touch. Disabled and condition-locked fields skip validation. |
| Static view and ref | renderLabel and renderView customize the static label and value. The ref exposes id, autoId, isFocused, isInline, isViewed and regexPattern, in addition to focus, blur, inline editing, clear, reValidate, formControl and both separators. |

Use `new RegExp('^' + ref.current.regexPattern)` to check a complete displayed value. For drafts, use the actual input. The sign alone can be an intermediate state. React reports focus after the browser moves it and avoids replaying a model change for a formatting-only edit.

## Editing comparison

At 4aa403a the isolated Angular 19.2.21 TestBed above exercised the numeric component alongside the built React package. Across 588 paste actions, displayed text, form and raw values, invalid and dirty flags, caret and callback sequences matched. The cases included whitespace, negatives, malformed separators, overflow, partial selections and precision 0, 2 and 3 for both grouping styles.

A separate comparison passed 20 text samples and all selection ranges to the v19 keydown handler and the React key guard. For each combination of sign, format and precision it tried digits, plus, minus, two separators, e, x and a space. All 18 patterns and 136,782 printable key decisions matched. React keeps browser navigation and modifier shortcuts available. The [editing tests](src/input-number.editing.spec.tsx) cover cursor movement, parent replacement, live errors, templates and IME cancellation. A rejected composition restores the exact draft including trailing zeroes. A changed model or policy discards the old draft.

Try `/#input-number` in the showcase. Select the entire budget and paste `1,234.567`. The input displays `1.234,56` and reports `1234.56` once. Enter blurs this example. The [Chromium checks](../../../../e2e/showcase.spec.ts) use keyboard input, a browser ClipboardEvent and simulated composition events. They do not exercise a physical IME or the OS clipboard. Focus via the ref uses a 100 ms delay. The isFocused getter reflects actual focus.
