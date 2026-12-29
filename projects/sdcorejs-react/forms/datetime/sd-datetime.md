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

The [Angular v19 source](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/datetime) and its typing and time-zone specifications define the following behavior.

| Action | Display and model |
| --- | --- |
| Enter a full value | The editor displays dd/MM/yyyy HH:mm by default. A complete change emits yyyy/MM/dd HH:mm:00. With showSeconds enabled both formats include seconds. Toggling precision leaves the bound value intact. |
| Write only digits | The separators come on their own: `281220260905` becomes `28/12/2026 09:05`. A date with the year first, such as `2026-12-28T09:05`, is put in the order of the field. |
| Edit a single digit | The current draft stays visible. The previous model survives incomplete or invalid input. |
| Press Enter or leave | A short entry such as `1/2/2027 9:05` becomes `01/02/2027 09:05`. An impossible day and an incomplete format have separate localized errors. An empty draft commits null. |
| Change the model externally | A new display replaces the current draft silently. The clear action resets the draft and sends one null for an existing value. |
| Open the calendar | Alt + ArrowDown or the calendar button opens the anchored clock and calendar. Now updates the pending choice. Confirmation commits it. Escape dismisses it and restores input focus. |

The field calls onModelChange before onSdChange. Its ref exposes formControl, focusInputElement, focus, blur, open, close and clear. The input and calendar share min and max limits. These override minDate and maxDate. TODAY denotes the current clock time at the selected precision. A typed value outside the limits has a validation error. The picker disables confirmation outside the limits.

## Time zones and registration

The [provider time zone](../../services/date-time/sd-date-time.md) determines the displayed clock for an instant. A zone-less model keeps its local digits. To store an instant, set transform to ISOString or UTCString. With Asia/Ho_Chi_Minh and seconds enabled, entering `16/08/2026 00:20:30` emits `2026-08-15T17:20:30.000Z` for ISOString. The ref and data-value always reflect the committed display text. The named form entry follows the original model with a transform. With a named zone and no transform it preserves readable inputs, including timestamp zero, and normalizes missing or unreadable values to null. In local mode without a transform it follows the committed display text.

## Calendar and clock

The [component](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/datetime/src/datetime.component.ts#L505-L540) seeds the [panel](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/datetime/src/datetime-panel.component.html) from the model. The Angular package lock pins @sdcorejs/angular-material-datetime 1.0.4. The React implementation keeps this control local to the forms package.

| Action | Result |
| --- | --- |
| Open | Focus the selected day or the closest day within bounds. Seed the clock from the committed value, or the configured clock for an empty model. |
| Select a day | Keep the draft time. A boundary day stays selectable when some of its hours are valid. |
| Edit the clock | Keep the draft day. Hours wrap at 24 and minutes and seconds at 60. ArrowUp and ArrowDown move one unit, Home and End go to its limits. A typed number is clamped. There is no carry to other units. |
| Now | Replace only the draft with the current time in the configured zone. |
| Confirm | Disable outside the exact limits. A valid choice clears a previous text error, applies precision, serializes once and closes. |
| Cancel or Escape | Discard the draft and restore the edit action. Outside clicks keep their target. Reopening reads the latest model. |
| Parent replacement | Discard the open draft when the source display, precision or configured zone changes. Disabling the field also closes it silently. |

## Migrating from the native picker

Find the dialog by its accessible name, a day button inside the table, and spinbuttons named by hour, minute and optionally second. The native datetime-local input is no longer present. The localized Now action updates the draft. Use the confirm button to apply it. The [date field](../date/sd-date.md) and datetime control share the calendar, input, focus handling and inline display. Try the keyboard and dialog flow at `/#datetime`.

For a compact entry, use `viewed="inline"` with renderLabel and renderView. The edit button uses the plain label as its accessible name and the displayed time as its description. Use ref.enterInlineEdit() for inline mode or ref.open() for either editor. Inspect ref.isOpen, inputId and panelId for focus and integration tests. The clock uses localized plus and minus controls. The panel opens and restores focus without the Angular timer. The inline display remains visible while editing. Empty values seed from the provider clock. Timestamp zero is a real instant.

## Reference checks

The isolated comparison used v19 at 4aa403a, Angular 19.2.21 TestBed, Material 19.2.19 and the registry tarball of @sdcorejs/angular-material-datetime 1.0.4 verified against the v19 lockfile integrity. It did not add Angular dependencies to this package. For each host time zone it exercised the actual spinner with 2,016 input or keyboard operations and the picker with 225 date and time combinations on and around a leap day. All results matched the React clock helpers and bound checks.

A separate probe compiled the pinned field, form connector, model-facing control and panel. It isolated the view, label, icon, button, header and translation peers and supplied the same independently checked date service on both sides. It checked initial display and ref values, registered form values, empty and invalid flags, data-value and the ordered events after a changed date and time. The reference used picker confirmation and React used a complete text edit for that comparison. The [component tests](src/datetime.component.spec.tsx) cover actual selection, cancellation, focus and invalid drafts.

Six provider zones, three transform settings, two precisions and eleven model inputs produced 396 scenarios per host. Unreadable or missing zoned values produced 30 differences per host before the registration fix. All 792 matched in Asia/Ho_Chi_Minh and America/Los_Angeles after the fix. The [browser tests](../../../../e2e/showcase.spec.ts) include a leap day, both precision settings and inline keyboard return.

## Local clock confirmation

The [v19 text helpers](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/datetime/src/datetime.component.ts#L106-L138) validate the calendar day and numeric units. When a host clock skips an hour, the browser moves a valid local time forward on confirmation. On a machine set to America/Los_Angeles, confirming `8/3/2026 2:15:47` produces `08/03/2026 03:15:47`. An invalid date such as February 31, hour 24 or minute or second 60 still fails. A provider zone is applied separately when converting to a stored instant. The examples describe the browser clock and do not establish behavior for every historical time zone.

The isolated comparison exercised 15,378 inputs on each of two hosts, including leap centuries, clock boundaries, shorthand and invalid digits. Asia/Ho_Chi_Minh matched throughout. America/Los_Angeles initially differed for 30 missing times on March 8. After separating day validation from local clock application, all 30,756 outcomes matched. The suite also includes an explicit Los Angeles browser context and a local edit regression.

As in [SdDate](../date/sd-date.md#boolean-attributes-and-errors), required, disabled, clearable and hideInlineError accept booleans, bare attributes and their true and false strings. The same rule applies to showSeconds. A hidden error retains its linked description and a visible indicator.
