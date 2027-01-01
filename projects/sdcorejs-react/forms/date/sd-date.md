# SdDate

Source contract compared against [Angular v19 forms/date](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/date), its models/sd-calendar-day, typing and zone specs and [date-time service](../../services/date-time/sd-date-time.md). This is a date-only field. It does not represent a time of day.

| Source | React behavior |
| --- | --- |
| date.component and HTML | Display dd/MM/yyyy. Emit canonical yyyy/MM/dd or an explicitly requested transformed instant. A controlled update from the parent is silent. The editable view uses Ant Design Input and field labels. |
| date-input.util | Format at most eight digits, preserve the caret through inserted separators and parse only complete existing days. A pasted `2026-12-28` or `1/2/2026` is a whole date and gets the order of the field. Use the documented DateUtilities parser and a round-trip check. |
| date.typing-commit.spec | A partial entry leaves the previous model intact. Blur or Enter exposes an unfinished entry as a format error and commits an intentionally empty field to null. Invalid calendar days and filtered dates remain visible without changing the model. |
| date.time-zone.spec and sd-calendar-day | An instant belongs to its calendar day in the configured zone. A zone-less date keeps its digits. In local mode without a transform the parent registry holds the picker Date. With a zone, the registry retains valid source values. A transform preserves the model even if the editor cannot read it. |
| Constraints | min and max take precedence over minDate and maxDate. TODAY belongs to the configured zone. Bounds validate a typed day. dateFilter rejects a blocked day without changing the model. |
| Calendar interaction | Alt + ArrowDown and the calendar button open an anchored dialog. A date outside the limits or refused by dateFilter cannot be selected. Select a day to save and return focus. Escape cancels navigation. |

The [shared grid](src/month-grid.tsx) follows the provider locale. The [keyboard guide](../chip-calendar/sd-chip-calendar.md#period-navigation) covers switching months and years, page keys and clamping at month boundaries. Weeks start on Monday in Vietnamese and Chinese, and on Sunday in English, Japanese and Korean, as in Angular. The React field adds a readonly option. Static links use the same URL policy as SdInput.

## Controlled example

```tsx
import { useState } from 'react';
import { SdDate, type SdDateModelValue } from '@sdcorejs/react/forms/date';

export function DeliveryDay() {
  const [day, setDay] = useState<SdDateModelValue>('2026/08/15');
  return <SdDate name="delivery" label="Delivery day"
    clearable model={day} onModelChange={setDay}
    min="2026/01/01" maxDate="2026/12/31"
    dateFilter={date => date.getDay() !== 0} />;
}
```

Use transform="ISOString" or transform="UTCString" for a serialized start-of-day instant. For example midnight on 20 May 1960 in Asia/Ho_Chi_Minh corresponds to 16:00 UTC on the preceding day. The [configuration example](../../services/date-time/sd-date-time.md) explains historical zone offsets. The field emits onModelChange before onSdChange. The ref exposes formControl, inputId, panelId, isOpen, focus, focusInputElement, open, close, blur and clear. Use close(true) to restore input focus and close() to leave focus alone. The browser scenario at `/#date` tests rejected days, keyboard editing, focus restoration and clear. The [condition example](../../../../showcase/src/operator.tsx) covers a locked inline editor. Physical devices and engines other than Chromium remain outside the browser matrix.

## Picker contract

The [v19 DP-03 and DP-04 cases](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/date/src/date.component.spec.ts#L119-L145) define the calendar interaction. These checks extend the typing contract above.

| Case | Expected behavior |
| --- | --- |
| Open | Start on the committed day or the provider's today, clamped to the current bounds. Highlight the selected date. |
| Navigation | Show the shared previous, period and next buttons and describe the period action. Disable out-of-range navigation. Choosing a year or month moves focus without changing the model. |
| Filter | Keep unavailable days visible and marked disabled. Do not commit them. Continue to surface a blocked typed date as a validation error. |
| Select | Commit an allowed day once, then close and restore focus. Selecting the same day clears a draft. |
| Dismiss | Escape returns focus. Clicking another element leaves focus there. Keep a rejected draft available for correction. Dismiss silently if the parent disables the field. |
| Zoned value | The input data-value and ref expose a native date carrying the visible digits. With a named zone or transform, the form registry still mirrors the public model. |

## Migrating from the confirmation dialog

Locate the text box by label and the dialog by role. The earlier native date input and confirm button are gone from the single-day picker. Use the calendar table to find a day. Check aria-disabled and aria-pressed for availability and selection. To assert a change, wait for the dialog to close and check the external model. No confirmation click is needed. The [range picker](../date-range/sd-date-range.md#calendar-selection) closes on the second day. The [datetime calendar](../datetime/sd-datetime.md#calendar-and-clock) also includes a clock and requires explicit confirmation.

For a transformed or zoned value use the model, change callback or registered form value for the original representation. The ref now exposes the editor Date and the corresponding data-value contains its ISO representation. Its local date digits are the day shown to the user. Serializing that carrier directly could use the wrong time zone. For example, choosing 9 March 2026 in America/Los_Angeles with ISOString emits `2026-03-09T07:00:00.000Z` after the daylight saving change.

## Inline editing and labels

The [v19 inline cases](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/date/src/date.component.spec.ts#L766-L810) require visible text throughout editing, a separate clear action and a static viewed state.

| Mode | Visible value | Entry and exit |
| --- | --- | --- |
| Regular | Editable text | Open with the calendar button or Alt + ArrowDown. Use renderLabel for custom top labels. |
| Inline | Formatted day, custom renderView or a link | Press Enter or Space on the edit button or activate the date text. A link has its own action. Restore focus to the edit button after choosing a date, Escape or clear. |
| Static | Formatted day, custom renderView or a link | Viewed, disabled inline and readonly inline values have no editing or clearing actions. |

```tsx
<SdDate
  label="Handover"
  name="handover"
  viewed="inline"
  model={day}
  onModelChange={setDay}
  clearable
  renderLabel={label => <span>{label}</span>}
  renderView={(_, text) => <strong>{text || 'Unscheduled'}</strong>}
/>
```

The inline trigger has the localized edit action and the plain label as its name. The displayed value and any error or hint supply its description. Give renderLabel a corresponding plain label. The custom label applies to the separate label, static and inline content. When supplying hyperlink, keep the rendered content noninteractive. The link and edit button are siblings. Required values have no clear action.

The [handover example](../../../../showcase/src/editors.tsx) keeps a hidden input with the current display text for native FormData. The registered model still follows the zone and transform rules above. The visible button receives the QA attributes. The React editor opens the shared panel directly, so there is no additional textbox in the tab order.

## Filter conditions

The [date control](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/date/src/date.component.ts#L195-L227) and [operator chip](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/components/operator/src/operator-chip.component.ts) distinguish a parent write from a menu choice.

| Action | Result |
| --- | --- |
| Supply one condition | Synchronize it once and hide the menu. Do not clear the parent model. |
| Choose a value condition | Keep the day and focus its editor. |
| Choose NULL or NOT_NULL | Clear a stored day once. Keep the menu usable and focused, disable editing and omit the date from the active form. |
| Clear a date | Keep the selected condition. |

The [condition tests](src/date.operator.spec.tsx) exercise timestamp zero, user choices, externally supplied dates and form exclusion. For an explicit change the condition callback runs before the model and date callbacks. The condition menu remains reachable while the date editor is locked. A parent can also disable the entire control. For `autoId="delivery"`, the condition host uses `forms-date-delivery-operator`. Open `/#operator` to try this with the inline handover date.

## Day values and comparison evidence

| Configuration | Ref and input | Value in useSdForm |
| --- | --- | --- |
| Local, no transform | Local calendar Date or null | The same Date or null |
| Named zone, no transform | Local calendar Date or null | Original readable value, including timestamp zero. Missing and unparseable inputs register as null. |
| ISOString or UTCString | Local calendar Date or null | Original model until the next accepted edit. This includes initial undefined, null and invalid inputs. |

The local reference probe used Angular 19.2.21 TestBed and Material 19.2.19 with the pinned date component, strict date-fns adapter, actual form connector, model-facing control and date utilities. Icons, view, label, menu, header and translations were isolated. Both sides used the independently checked Core date service. It compared the initial editor and registered value, displayed text, empty and invalid state, serialized data and the ordered event pair after choosing the 18th of the active month.

Across the local zone, UTC, Asia/Ho_Chi_Minh, Pacific/Kiritimati, America/Los_Angeles and Asia/Kathmandu, three transform settings and eleven initial inputs produced 198 scenarios in each host zone. They all matched on hosts set to Asia/Ho_Chi_Minh and America/Los_Angeles after fixing initial registration for absent or unreadable zoned dates. The input helpers also matched 13,398 date strings and 1,432 formatting, partial input and caret comparisons per host, including leap centuries, impossible dates, deletion and mixed text. The checked-in [regressions](src/date.component.spec.tsx) cover the original registration failures. These local comparisons are separate from the normal workspace test count.

## Boolean attributes and errors

Use booleans for required, disabled, clearable and hideInlineError. For attribute-based migrations the empty string and the string true also enable them. The string false and null disable them. The field exposes validation data independently of the touched state. When hideInlineError is enabled the visible error indicator has a title, and the linked message stays available to assistive technology.
