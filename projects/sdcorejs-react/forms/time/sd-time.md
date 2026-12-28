# SdTime

Compared [Angular v19 forms/time](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/forms/time) at 085d4788. The time value and picker adapter use the framework-independent MIT sources and test vectors. The API is a wall-clock string. No time zone or calendar date is part of the model.

| Source | React contract |
| --- | --- |
| time-value | Parse H:mm and HH:mm, normalize valid input to HH:mm, enforce inclusive boundaries and align minute steps to min or midnight. |
| time-picker.adapter | Only the adapter uses a fixed local date. No date escapes into a field value. |
| time.component | Controlled editing keeps invalid text separate from the last valid model. Empty input commits null. Emit onModelChange before onSdChange. |
| time.component.html and styles | The separate linked label, required mark, size and picker target match the date editor. Arrow keys step through valid minutes. Disabled, readonly and viewed policies are independent. |

Use `sdValidateTime('08:17', { min: '08:02', step: 15 })` to test alignment. It returns null for a valid value. Model and picker behavior have separate verification.

The number keyboard of a phone has no colon. Four digits complete while typing, `0905` → `09:05`. When the field is left or Enter is pressed, `930` becomes `09:30` and `9` becomes `09:00`. Digits that are not a time stay as typed. An error shows when the field is left or after Enter, not while typing, and `form.reset()` drops text that is no time. The panel opens at the time of the field. Deleting the colon and text from an input method are left alone. `sdCompleteTimeDigits(text, final)` does the same for your own field.

## Controlled example

```tsx
import { useState } from 'react';
import { SdTime, type SdTimeModelValue } from '@sdcorejs/react/forms/time';

export function Appointment() {
  const [time, setTime] = useState<SdTimeModelValue>('08:00');
  return <SdTime label="Appointment" model={time} onModelChange={setTime} min="08:00" max="17:00" step={15} clearable />;
}
```

Use the clock button or Alt + ArrowDown. A panel under the field lists the hours and minutes that satisfy min, max and step. Choosing an hour keeps the panel open. Choosing a minute applies the time and restores focus. With the keyboard, the arrow keys, Home and End move the draft, Left and Right switch between the two lists, and Enter applies it. Escape and an outside click discard the draft. ArrowUp and ArrowDown increment and decrement by the step with inclusive clamping. A complete time outside the constraints still updates the text model and fails validation. Incomplete or malformed text stays local. A change to the external value discards that draft.

The editor uses Ant Design Input, a visible label and an anchored panel in 24-hour form. The Angular Material floating-label animation and its spinner are absent. The floatLabel prop is accepted for migration. It has no visual effect. Use a ref for focus, open, clear and formControl. The showcase route is `/#time`.

## Source review

Compared property by property with Angular `4aa403a16790db3d544f3b005d49a7f01788a25b` on 2026-12-17, and the typed digits with `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144` on 2026-12-22. Boolean properties accept an empty string and text such as `"false"`, like an HTML attribute. `renderLabel(label)` and `renderView(value, text)` replace the Angular label and view templates of a static field. The editor publishes `data-disabled`, `data-required`, `data-invalid` and `data-error-message` for automation. `data-invalid` follows the visible error, so an untouched field is not marked as failed.

The [attribute contract tests](../models/src/field-contract.spec.tsx) cover these points. The control has not been run side by side with Angular at this revision.
