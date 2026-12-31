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

The default chip format is dd/MM/yyyy. Set displayFormat for a different presentation. Set transform to ISOString or UTCString to serialize midnight in the provider zone for each day. The form mirrors the accepted model when a transform is set. The ref keeps normalized day keys. Each successful user edit emits onModelChange and then onSdChange with a new array. Changing a parent prop emits no event. Required checks emptiness and minCount and maxCount apply to nonempty lists.

## Interaction

- Press Enter, Space or ArrowDown to open the month. The initial day comes from startAt, the selected day nearest today with later ties preferred, or today. Opening respects the date bounds.
- Move with arrow keys. Home and End move to the first and last day of the month. PageUp and PageDown change month, with Alt or Shift changing year. The focusable day exposes its full localized date, pressed state and availability.
- Select and deselect immediately. Escape and Done close the dialog and restore input focus. An outside click closes it and keeps the clicked target. All three paths retain changes. Only removable days are cleared.
- When the dialog is closed, ArrowLeft or Backspace moves to the last visible chip. Disabled, readonly and viewed fields prevent writes. The ref exposes formControl, isOpen, focus, open, close, clear, remove and onSelectDate.

## Reference checks

Reviewed [Angular v19 chip-calendar](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/chip-calendar) including its model conversion, selection rules, template and tests. The [comparison](../../../../scripts/parity/compare-calendar.mjs) checks the four public type aliases against emitted declarations and compares rendered day keys with the pinned Angular normalizer. The [control tests](src/chip-calendar.component.spec.tsx) cover registration, transforms, filters, protected entries, focus, validation and parent writes.

React uses the native popover layer where available and a positioned dialog otherwise. Ant Design supplies actions and icons. The dialog stays in the field subtree so validation can distinguish edits inside the calendar from a real exit. The panel maintains a 6 px gap with an 8 px viewport margin when space allows. The [period button](#period-navigation) switches between days and years. The visible title names the button. Its description gives the action.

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

## Form values and parent writes

[The v19 model-facing control](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/models/src/sd-model-facing-control.ts) separates the dates that the editor sees from the original values a parent registers. Count limits and required validation apply to usable days.

| Parent input | Editor and ref | Registered form value |
| --- | --- | --- |
| Null or omitted | Null, no chips | Null by default. With a transform, retain null or undefined as supplied. |
| Empty list | Empty list | Empty list |
| Dates, timestamps, mixed or repeated entries | Unique readable keys in first-occurrence order | With no transform, normalized keys. With a transform, the parent's original list, including duplicates, until an edit is accepted. |
| User changes a day | Next list of keys after the parent accepts the change | One new array in the selected format via `onModelChange`, followed by `onSdChange`. The form reads the accepted model. |

For example, a parent-supplied timestamp of 0 stays 0 in an ISO-transformed form until a user action emits a new array. Changing `transform` alone never converts the parent's value in place or emits an edit. Disable the control to exclude it from the form. Read `ref.current.days` for normalized keys and `ref.current.sortedDays` for display order.

## Formatting and comparison evidence

Example patterns include `dd/MM/yyyy`, `M/d/yy`, `EEE, d MMM yyyy` and `EEEE 'on' M/d/yy`. The field compiles the format once per locale and pattern. Quoted text is literal. Single or double day and month tokens, year tokens, month names and weekday names are supported. The aliases shortDate, mediumDate, longDate and fullDate use the browser's locale data. This formatter targets calendar days. ICU spelling, punctuation and abbreviations can vary across platforms. Angular-specific week numbers, time-zone labels and eras are outside this formatter.

An isolated Angular 19.2.21 TestBed comparison used the v19 component, template, form connector, model-facing control and date helpers at 4aa403a. Icon, button, label, view, header, position and translation peers were isolated. Both renderers used the same separately checked date service. For each of six provider zones, three transform settings and ten imported models, the comparison read the form, editor, normalized and visible days, data count and data value, then compared model and change events after one selection. All 180 cases matched after separating the two control values. The [reproducible day check](../../../../scripts/parity/README.md#reproduce-the-multi-date-comparisons) additionally tests both render slots against the pinned helper. The example on `/#chip-calendar` lets you inspect the form before and after an edit in the Vietnam time zone.

As with [SdChip](../chip/sd-chip.md), an outside press keeps the full editor in place until release. This prevents a multi-line selection from collapsing into a short preview while the user is still pressing an action below it.

## Period navigation

The [v19 header](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/directives/src/calendar-header.component.html), popup case DP-08 and Material 19 define the following behavior. Selecting a year or month only moves focus. Only selecting a day can edit the model.

| Panel | Period button | Previous or next | Arrow keys | Home and End | Alt with PageUp or PageDown |
| --- | --- | --- | --- | --- | --- |
| Days | Show 24 years | One month | One day or one week | First and last day | One year |
| Years | Back to days | 24 years | One or four years | First and last year on the page | 240 years |
| Months | Back to days | One year | One or four months | January and December | Ten years |

PageUp and PageDown follow the two header arrows. Shift is still accepted in the day grid as a shortcut for Alt. The week starts on Monday in Vietnamese and Chinese, and on Sunday in English, Japanese and Korean. The grid restores focus to the active cell and scrolls inside the dialog on a short screen. Header hooks are `data-chip-calendar-previous`, `data-chip-calendar-period` and `data-chip-calendar-next`. Both month names and weekday abbreviations follow the current Core locale.

For the year grid, maxDate fixes the last year of a page. Without maxDate, minDate fixes the first year, or year zero anchors the pages. Days before minDate and after maxDate cannot be selected. A month or year is available when at least one day can be added or removed. Supply pure dateFilter and removable predicates. The calendar may test each day to find the first available one. On a full list the picker only checks removable keys.

The ref exposes visibleDays in displayed order, hiddenCount, hasRemovable, isRemovable(dayKey) and dateClass(localDate). A chosen day has the `sd-chip-calendar-selected` class, plus `sd-chip-calendar-locked` if protected. Check aria-disabled for the complete selection rule, which also includes bounds.

In an isolated Angular 19.2.21 TestBed, the native adapter and Material 19.2.19 calendar handled all four arrows, both edge keys and normal and Alt page keys. Ten starting dates, five boundary combinations and three calendar views produced 1,500 comparisons of the active date with the [React navigation functions](../date/src/calendar-period.ts) in each host zone. Asia/Ho_Chi_Minh and America/Los_Angeles both matched. This local comparison checks dates after keyboard movement. The [browser cases](../../../../e2e/showcase.spec.ts) cover labels, focus, changing views, one leap day edit, a short viewport and touch activation.
