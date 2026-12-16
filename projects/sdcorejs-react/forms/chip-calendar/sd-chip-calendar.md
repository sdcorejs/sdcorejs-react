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
- Select and deselect immediately. Escape and Done close the dialog and restore input focus. An outside click closes it and keeps the clicked target. All three paths retain changes. Only removable days are cleared.
- When the dialog is closed, ArrowLeft or Backspace moves to the last visible chip. Disabled, readonly and viewed fields prevent writes. The ref exposes formControl, isOpen, focus, open, close, clear, remove and onSelectDate.

## Reference checks

Reviewed [Angular v19 chip-calendar](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/chip-calendar) including its model conversion, selection rules, template and tests. The [comparison](../../../../scripts/parity/compare-calendar.mjs) checks the four public type aliases against emitted declarations and compares rendered day keys with the pinned Angular normalizer. The [control tests](src/chip-calendar.component.spec.tsx) cover registration, transforms, filters, protected entries, focus, validation and parent writes.

React uses the native popover layer where available and a positioned dialog otherwise. Ant Design supplies actions and icons. The dialog stays in the field subtree so validation can distinguish edits inside the calendar from a real exit. The panel maintains a 6 px gap with an 8 px viewport margin when space allows. Month and year panels, model registration and format strings remain under review.

## Trigger and dialog contract

The [v19 template](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/chip-calendar/src/chip-calendar.component.html), field and popup specifications define the interaction below.

| Source behavior | React boundary |
| --- | --- |
| B1 and B3 | A labelled readonly combobox, a separate calendar toggle and the overflow button all open the same panel. The placeholder appears only for an empty selection. Focusing the field leaves extra days folded. Opening shows all days. |
| A4 | Entering the calendar keeps the field untouched. Selecting a day dirties the field. Close or leave the whole control to expose validation. |
| A6 | Use a full localized date as each chip's accessible name and for the remove action. A locked chip includes the reason. The visible format can be shorter. |
| Custom content | `renderPreview(days)` gets normalized days in model order and opens the editor on activation. `renderView` keeps the sorted days for static display. `renderLabel` customizes top and viewed labels. |
| Focus and position | Anchor to the field outline. Keep Tab within the panel. Escape and Done return to the combobox. Outside clicks keep their target. The popup remains open after changing days. |
| QA hooks | With `autoId="duty"`, use `forms-chip-calendar-duty` on the combobox. Append `-more`, `-clear`, `-open` and `-panel` for the secondary actions. Footer buttons use the additional `components-button-` prefix and end in `-clear-all` and `-done`. |

## Updating existing tests

Locate the labelled field by `getByRole('combobox', { name: 'Shifts' })`. Earlier builds used one button for both the label and the calendar icon. The native input now has its own label, and the icon button has the localized open-calendar name. Both expose the current expanded state and refer to the open dialog. The combobox role permits that ARIA relationship on a readonly input. The value attribute for automation contains normalized day keys in model order even with a wire transform.

The [group lesson example](../../../../showcase/src/editors.tsx) starts with three days, one protected. Clearing the rest keeps the dialog open. After Done the input describes the minimum count error. Add a second day and close again to remove the warning.
