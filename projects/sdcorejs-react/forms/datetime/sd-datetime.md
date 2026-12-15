# SdDatetime

Use a controlled value for an appointment with a time of day. The field accepts a Date, epoch milliseconds, canonical string, ISO timestamp or UTC string. It also accepts a null or undefined model.

```tsx
import { useState } from 'react';
import { SdDatetime, type SdDatetimeModelValue } from '@sdcorejs/react/forms/datetime';

export function Appointment() {
  const [start, setStart] = useState<SdDatetimeModelValue>('2026/08/15 09:30:45');
  return <SdDatetime name="start" label="Appointment" model={start} onModelChange={setStart}
    showSeconds min="2026/01/01 00:00:00" clearable />;
}
```

## Entering a time

The [Angular v19 source](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/forms/datetime) and its typing and time-zone specifications define the following behavior.

| Action | Display and model |
| --- | --- |
| Enter a full value | The editor displays dd/MM/yyyy HH:mm by default. A complete change emits yyyy/MM/dd HH:mm:00. With showSeconds enabled both formats include seconds. Toggling precision leaves the bound value intact. |
| Edit a single digit | The current draft stays visible. The previous model survives incomplete or invalid input. |
| Press Enter or leave | A short entry such as `1/2/2027 9:05` becomes `01/02/2027 09:05`. An impossible day and an incomplete format have separate localized errors. An empty draft commits null. |
| Change the model externally | A new display replaces the current draft silently. The clear action resets the draft and sends one null for an existing value. |
| Open the calendar | Alt + ArrowDown or the calendar button opens an SdModal. Now updates the pending choice. Confirmation commits it. Escape dismisses it and restores input focus. |

The field calls onModelChange before onSdChange. Its ref exposes formControl, focusInputElement, focus, blur, open, close and clear. The input and calendar share min and max limits. These override minDate and maxDate. TODAY denotes the current clock time at the selected precision. A typed value outside the limits has a validation error. The picker disables confirmation outside the limits.

## Time zones and registration

The [provider time zone](../../services/date-time/sd-date-time.md) determines the displayed clock for an instant. A zone-less model keeps its local digits. To store an instant, set transform to ISOString or UTCString. With Asia/Ho_Chi_Minh and seconds enabled, entering `16/08/2026 00:20:30` emits `2026-08-15T17:20:30.000Z` for ISOString. The registered form value follows the model in a configured zone or with a transform. In local mode without a transform it follows the committed display text.

## Compatibility

The [date field](../date/sd-date.md) and this control share an Ant Design input, validation details and dialog. The dialog uses a native datetime-local input to support device keyboard and calendar preferences. Its layout and locale depend on the browser. Inline mode renders a borderless editor. Angular's Material panel and click-to-open inline face differ. Equivalence across browser engines, DST gaps and every interaction with a custom validator remains under review. Try the keyboard and dialog flow at `/#datetime`.
