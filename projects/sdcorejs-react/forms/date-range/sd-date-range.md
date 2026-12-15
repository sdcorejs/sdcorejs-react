# SdDateRange

Compared [Angular v19 forms/date-range](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/forms/date-range), including date-range.component, its HTML and styles, specs for the aggregate form and time zones and the standalone value type. Date handling follows [SdDate](../date/sd-date.md) and [SdDateTimeService](../../services/date-time/sd-date-time.md).

| Angular behavior | React mapping |
| --- | --- |
| SdDateRangeValue | Optional from and to are strings or null. Clear writes both nulls. Controlled writes from the host are silent. |
| Aggregate form control | Register once under name. Local untransformed endpoints are Date objects. An explicit zone or transform registers model strings. |
| Filter, min, max and required | Both dates are mandatory if required. Respect TODAY, lower and upper bounds. Show an error for invalid calendar input or reverse order. |
| Text input | Commit changed values on blur or Enter. Suppress the business callback when focus moves between endpoints. Clear and Enter notify immediately. |
| Calendar selection | Show two native date fields in one SdModal. Count both endpoints in calendar days. Apply writes each transformed endpoint independently. |

The React implementation uses visible, separately named endpoints and an explicit confirmation. The Angular shared calendar header, operator chip, floating material label and its close-event timing are not fully ported. The native picker follows the browser locale. Cancel discards pending picker edits.

## Controlled example

```tsx
import { useState } from 'react';
import { SdDateRange, type SdDateRangeModelValue } from '@sdcorejs/react/forms/date-range';

export function Period() {
  const [range, setRange] = useState<SdDateRangeModelValue>({ from: '2026/03/07', to: '2026/03/09' });
  return <SdDateRange label="Period" name="period" clearable
    model={range} onModelChange={setRange} />;
}
```

Use the shared open button or Alt + ArrowDown to edit both endpoints. A completed range shows the start day and month, the full end date and a localized count. A same-day selection counts as one day. For example a March 7–9 selection in New York counts as three days even when one calendar day lasts only 23 hours. A host reset between endpoint edits cancels a pending business callback. Clear publishes one object with two null values. Try the interactive example at `/#date-range`.
