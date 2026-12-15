# SdDate

Source contract compared against [Angular v19 forms/date](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/forms/date), its models/sd-calendar-day, typing and zone specs and [date-time service](../../services/date-time/sd-date-time.md). This is a date-only field. It does not represent a time of day.

| Source | React behavior |
| --- | --- |
| date.component and HTML | Display dd/MM/yyyy. Emit canonical yyyy/MM/dd or an explicitly requested transformed instant. A controlled update from the parent is silent. The editable view uses Ant Design Input and field labels. |
| date-input.util | Format at most eight digits, preserve the caret through inserted separators and parse only complete existing days. Use the documented DateUtilities parser and a round-trip check. |
| date.typing-commit.spec | A partial entry leaves the previous model intact. Blur or Enter exposes an unfinished entry as a format error and commits an intentionally empty field to null. Invalid calendar days and filtered dates remain visible without changing the model. |
| date.time-zone.spec and sd-calendar-day | An instant belongs to its calendar day in the configured zone. A zone-less date keeps its digits. In local mode without a transform the parent registry holds the picker Date. With a zone or transform the registry follows the public model. |
| Constraints | min and max take precedence over minDate and maxDate. TODAY belongs to the configured zone. Bounds validate a typed day. dateFilter rejects a blocked day without changing the model. |
| Calendar interaction | Alt + ArrowDown and the calendar button open an SdModal with a native date field. The browser provides its own calendar language. Confirmation validates the chosen day and returns focus. |

The native picker can expose a forbidden day in its browser calendar. Confirmation rejects the day and shows an error. Angular Material renders disabled cells and supports its own header. The React field adds a readonly option. Static linked values use the same URL policy as SdInput.

## Controlled example

```tsx
import { useState } from 'react';
import { SdDate, type SdDateModelValue } from '@sdcorejs/react/forms/date';

export function DeliveryDay() {
  const [day, setDay] = useState<SdDateModelValue>('2026/08/15');
  return <SdDate name="delivery" label="Delivery day" labelPlacement="top"
    clearable model={day} onModelChange={setDay}
    min="2026/01/01" maxDate="2026/12/31"
    dateFilter={date => date.getDay() !== 0} />;
}
```

Use transform="ISOString" or transform="UTCString" for a serialized start-of-day instant. For example midnight on 20 May 1960 in Asia/Ho_Chi_Minh corresponds to 16:00 UTC on the preceding day. The [configuration example](../../services/date-time/sd-date-time.md) explains historical zone offsets. The field emits onModelChange before onSdChange. A ref exposes formControl, focus, focusInputElement, open, blur and clear. The browser scenario at `/#date` tests rejected days, keyboard editing, focus restoration and clear. Angular picker layout, detailed operator timing and all browser engines remain under review.
