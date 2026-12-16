# SdDate

Source contract compared against [Angular v19 forms/date](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/date), its models/sd-calendar-day, typing and zone specs and [date-time service](../../services/date-time/sd-date-time.md). This is a date-only field. It does not represent a time of day.

| Source | React behavior |
| --- | --- |
| date.component and HTML | Display dd/MM/yyyy. Emit canonical yyyy/MM/dd or an explicitly requested transformed instant. A controlled update from the parent is silent. The editable view uses Ant Design Input and field labels. |
| date-input.util | Format at most eight digits, preserve the caret through inserted separators and parse only complete existing days. Use the documented DateUtilities parser and a round-trip check. |
| date.typing-commit.spec | A partial entry leaves the previous model intact. Blur or Enter exposes an unfinished entry as a format error and commits an intentionally empty field to null. Invalid calendar days and filtered dates remain visible without changing the model. |
| date.time-zone.spec and sd-calendar-day | An instant belongs to its calendar day in the configured zone. A zone-less date keeps its digits. In local mode without a transform the parent registry holds the picker Date. With a zone or transform the registry follows the public model. |
| Constraints | min and max take precedence over minDate and maxDate. TODAY belongs to the configured zone. Bounds validate a typed day. dateFilter rejects a blocked day without changing the model. |
| Calendar interaction | Alt + ArrowDown and the calendar button open an anchored dialog. A date outside the limits or refused by dateFilter cannot be selected. Select a day to save and return focus. Escape cancels navigation. |

The [shared grid](src/month-grid.tsx) follows the provider locale. The [keyboard guide](../chip-calendar/sd-chip-calendar.md#period-navigation) covers switching months and years, page keys and clamping at month boundaries. Week columns start on Monday. The React field adds a readonly option. Static links use the same URL policy as SdInput.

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

Use transform="ISOString" or transform="UTCString" for a serialized start-of-day instant. For example midnight on 20 May 1960 in Asia/Ho_Chi_Minh corresponds to 16:00 UTC on the preceding day. The [configuration example](../../services/date-time/sd-date-time.md) explains historical zone offsets. The field emits onModelChange before onSdChange. The ref exposes formControl, inputId, panelId, isOpen, focus, focusInputElement, open, close, blur and clear. Use close(true) to restore input focus and close() to leave focus alone. The browser scenario at `/#date` tests rejected days, keyboard editing, focus restoration and clear. Operator timing and other engines remain under review.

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

Locate the text box by label and the dialog by role. The earlier native date input and confirm button are gone from the single-day picker. Use the calendar table to find a day. Check aria-disabled and aria-pressed for availability and selection. To assert a change, wait for the dialog to close and check the external model. No confirmation click is needed. Range and datetime still require explicit confirmation.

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

The inline trigger has the localized edit action and the plain label as its name. The displayed value and any error or hint supply its description. Give renderLabel a corresponding plain label. The custom label applies to top, static and inline content. A floating label still uses text. When supplying hyperlink, keep the rendered content noninteractive. The link and edit button are siblings. Required values have no clear action.

The [handover example](../../../../showcase/src/editors.tsx) keeps a hidden input with the current display text for native FormData. The registered model still follows the zone and transform rules above. The visible button receives the QA attributes. The React editor opens the shared panel directly, so there is no additional textbox in the tab order.
