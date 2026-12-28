# SdTimeRange

Compared [Angular v19 forms/time-range](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/forms/time-range). The MIT value contract is shared with [time](../time/sd-time.md). The legend names the group. Each endpoint has a separate linked label and shares the same editor and picker metrics as a single time, including the completion of digits typed without a colon.

| Source | React contract |
| --- | --- |
| time-range-value | Normalize optional from and to independently. Keep explicit null endpoints. Required inputs take precedence over allowOpenEnded. |
| time-range.component | Register one aggregate field. Compare endpoints before emitting model and business events. Keep invalid local text visible. |
| time-range.component.html and styles | Use separate labeled start and end editors. Expose errors for missing endpoints, step, bounds and reverse order. |

`sdValidateTimeRange({from:'12:30',to:'11:30'})` returns range. A range that spans midnight needs a separate business rule.

## Controlled example

```tsx
import { useState } from 'react';
import { SdTimeRange, type SdTimeRangeModelValue } from '@sdcorejs/react/forms/time-range';

export function Shift() {
  const [range, setRange] = useState<SdTimeRangeModelValue>({ from: '08:00', to: '17:00' });
  return <SdTimeRange label="Shift" step={15} model={range} onModelChange={setRange} />;
}
```

A fieldset groups the two [time editors](../time/sd-time.md) under a single name in useSdForm. Each endpoint retains its own invalid text until corrected, cleared or replaced by a different external value. Setting allowOpenEnded permits a lone endpoint unless required is true. The error of a missing or unfinished end shows when the focus leaves both editors. `form.reset()` drops text that is no time. Clearing both through the ref publishes one object with both endpoints set to null. Use the ref to focus the first field or inspect formControl. Viewed mode renders a summary. The showcase route is `/#time-range`.

## Source review

Compared property by property with Angular `4aa403a16790db3d544f3b005d49a7f01788a25b` on 2026-12-17. Boolean properties accept an empty string and text such as `"false"`, like an HTML attribute. The automation id of the group is `forms-time-range-<autoId>`, and the endpoints add `-from` and `-to`. `renderLabel` and `renderView` replace the Angular templates of a static field. A static value reads `08:00 → 17:00`.

The [attribute contract tests](../models/src/field-contract.spec.tsx) cover these points. The control has not been run side by side with Angular at this revision.
