# SdChipCalendar

Use discrete calendar days for shifts, exceptions or holidays. Choose [SdDateRange](../date-range/sd-date-range.md) for a continuous period. Open `/#chip-calendar` to try day selection or `/#booking` for a schedule with exceptions.

```tsx
import { useState } from 'react';
import { SdChipCalendar, type SdChipCalendarModel } from '@sdcorejs/react/forms/chip-calendar';

export function Shifts() {
  const [days, setDays] = useState<SdChipCalendarModel>(['2026/03/08']);
  return <SdChipCalendar label="Shifts" name="shifts" model={days}
    onModelChange={setDays} clearable maxCount={3} maxVisible={2}
    removable={day => day !== '2026/03/08'}
    dateFilter={date => date.getDay() !== 6} />;
}
```

## Values and validation

Date objects, timestamps, canonical dates, ISO instants and RFC 1123 strings are read with [the provider time zone](../../services/date-time/sd-date-time.md). Unreadable entries are skipped. Each day appears once. Chips and the custom viewed renderer use chronological order. The registered value and event payloads preserve the original insertion order. For example, adding 7 March after 8 March displays 7 first and writes `['2026/03/08', '2026/03/07']`.

The key for `removable` is always yyyy/MM/dd. A false result keeps the day during keyboard deletion, removal from the month view and bulk clear. A selected day within bounds can still be removed if the filter or count limit changes. The filter receives a local Date carrying the visible calendar digits. Use minDate and maxDate for inclusive bounds. Both accept TODAY. When changing these bounds in a parent, reconcile existing values separately. The [training example](../../../../showcase/src/booking.tsx) clears days off when its range changes.

The default chip format is dd/MM/yyyy. Set displayFormat for a different presentation. Set transform to ISOString or UTCString to serialize midnight in the provider zone for each day. The form registry uses this same wire value. Each successful user edit emits onModelChange and then onSdChange with a new array. Changing a parent prop emits no event. Required checks emptiness and minCount and maxCount apply to nonempty lists. The legacy min and max count inputs have lower priority.

## Interaction

- Press Enter, Space or ArrowDown to open the month. The initial day comes from startAt, the selected day nearest today with later ties preferred, or today. Opening respects the date bounds.
- Move with arrow keys. Home and End move to the ends of the week. PageUp and PageDown change month, with Shift changing year. The focusable day exposes its full localized date, pressed state and availability.
- Select and deselect immediately. Escape, backdrop and Done close the dialog while retaining changes. The dialog restores trigger focus. Only removable days are cleared.
- When the dialog is closed, ArrowLeft or Backspace moves to the last chip. Disabled, readonly and viewed fields prevent writes. The ref exposes formControl, isOpen, focus, open, close, clear, remove and onSelectDate.

## Reference checks

Reviewed [Angular v19 chip-calendar](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/forms/chip-calendar) including its model conversion, selection rules, template and tests. The [comparison](../../../../scripts/parity/compare-calendar.mjs) checks the four public type aliases against emitted declarations and compares rendered day keys with the pinned Angular normalizer. The [control tests](src/chip-calendar.component.spec.tsx) cover registration, transforms, filters, protected entries, focus, validation and parent writes.

React uses an Ant Design dialog containing a Monday-first month table with localized labels. Navigation supports months and years from the keyboard. The Angular Material month and year selection panels, overlay positioning, development warnings and floating labels have no exact equivalents here. Component parity remains partial.
