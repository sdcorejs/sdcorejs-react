# SdInputNumber

## Source contract

Compared with Angular `81176b46ae4ce4642163adc8b62b9a67483c4be8`, `versions/v19/projects/sdcorejs-angular/forms/input-number/src/input-number.component.ts`, its template, component spec and paste spec. Status is partial.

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

The model uses JavaScript number precision. The input suppresses repeated change notifications when only formatting changed. The operator chip and exact browser IME and caret behavior remain partial.
