# SdInputNumber

## Source contract

Compared with Angular `4aa403a16790db3d544f3b005d49a7f01788a25b`, `versions/v19/projects/sdcorejs-angular/forms/input-number/src/input-number.component.ts`, its template, component spec and paste spec. Status is partial.

| Angular behavior | React mapping | Check |
| --- | --- | --- |
| `sd-input-number`, `model` alias | Controlled number, null when cleared, undefined pristine | Ant text input keeps incomplete decimal text |
| `format` inherited, `precision` 3 | ISO or Vietnamese grouping, numeric sign policy | Preserve zero, reject malformed input |
| Paste at selection | Prefer configured separators, accept either format, truncate fraction | No binary rounding or edits on rejection |
| Edit and clear | `onModelChange` then `onSdChange`, explicit clear ends with `onCleared` | No duplicate change on blur |
| Focus and Enter | `onSdFocus`, `onSdFocusForceBlur`, `onKeyupEnter` text, `onSdBlur` numeric | Blur on Enter opt-in |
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

The model uses JavaScript number precision. The input suppresses repeated change notifications when only formatting changed. The full number parser, IME and caret review remains open.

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
