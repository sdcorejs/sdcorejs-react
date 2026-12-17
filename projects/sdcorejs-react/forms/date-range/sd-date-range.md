# SdDateRange

Compared [Angular v19 forms/date-range](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/date-range), including date-range.component, its HTML and styles, specs for the aggregate form and time zones and the standalone value type. Date handling follows [SdDate](../date/sd-date.md) and [SdDateTimeService](../../services/date-time/sd-date-time.md).

| Angular behavior | React mapping |
| --- | --- |
| SdDateRangeValue | Optional from and to are strings or null. Clear writes both nulls. Controlled writes from the host are silent. |
| Aggregate form control | Register once under name. Local untransformed endpoints are Date objects. An explicit zone or transform registers model strings. |
| Filter, min, max and required | Both dates are mandatory if required. Respect TODAY, lower and upper bounds. Show an error for invalid calendar input or reverse order. |
| Text input | Commit changed values on blur or Enter. Suppress the business callback when focus moves between endpoints. Clear and Enter notify immediately. |
| Calendar selection | Use the shared anchored dialog and day, month and year navigation. Count days inclusively. Serialize each selected endpoint independently. |

The regular React editor uses two visible, independently named inputs. For a compact display, see [inline and static display](#inline-and-static-display).

## Calendar selection

The [Angular v19 DP-05 tests](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/date-range/src/date-range.component.spec.ts#L118-L159) check the pick-end prompt, completion and inclusive summaries. The [event handlers](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/date-range/src/date-range.component.ts#L591-L666) distinguish model changes from closing the picker.

| User action | Model and focus |
| --- | --- |
| Open with the calendar button, Alt + ArrowDown or ref.open() | Focus the first endpoint, the second when only that is set, or today. Clamp navigation to min and max. |
| Select a start in an empty or complete range | Publish the new start with a null end. Stay open and announce the end prompt. |
| Choose a day before a pending start | Replace the start and keep waiting. |
| Choose the same day or a later day | Publish both endpoints, close, notify onSdChange once and return focus. |
| Escape or click outside | Keep the current value, including an incomplete range. Notify onSdChange even if the value did not change. Escape restores focus. Outside activation keeps its own target. |
| Reopen | Show the selected days and localized inclusive count. Each day counts once across daylight saving changes. |

Both dates share one frame. The panel offers the last 7 days, this month and this quarter. A period is cut to min and max, and one that lies outside them is hidden. Choosing a period sends one pair and closes the panel.

Use a controlled parent and apply onModelChange on each selection. In the Angular Material probe, replacing an existing range could emit a momentary pair with the old end before clearing it. React sends a single pair per changed selection. This prevents subscribers from processing a stale end. The user-facing result and closing event are the same.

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

## Migrating from the confirmation dialog

Replace queries for two native date controls and a confirmation button with the dialog, its calendar table and the desired day buttons. Check aria-disabled for blocked days, aria-pressed for selected days and the live status for the end prompt. The ref exposes isOpen, panelId and close(true) for closing and focusing the editor. Handle a null end in onModelChange. If an application needs only completed periods, check both endpoints in onSdChange.

## Selection comparison

The local reference probe used the pinned v19 component, strict date adapter, form connectors, Angular 19.2.21 TestBed and Material 19.2.19. It used the same Core date service and isolated the icon, label, translations, header, view and menu peers. For each of six provider zones, three serialization settings and three initial ranges it ran 12 steps including restart, early close, unchanged close, completion and a same-day range. It compared the open state, both visible inputs, the registered form value, the final model emission for each step and all closing events. The [component tests](src/date-range.component.spec.tsx) separately assert counts and timing of React callbacks.

All 648 snapshots per host matched in Asia/Ho_Chi_Minh and America/Los_Angeles. In 72 steps per host the Angular input directives also emitted an intermediate model with the old end. This transient emission is intentionally omitted in React. The [browser tests](../../../../e2e/showcase.spec.ts) cover keyboard and touch navigation and check the actual prompt and inclusive status.

## Conditions and form values

The [condition and aggregate controls](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/date-range/src/date-range.component.ts#L215-L248) keep the condition actionable when the range is locked.

| Action | React contract |
| --- | --- |
| One entry in operators | Synchronize it once through onOperatorChange. Hide the menu and keep parent writes silent. |
| Select a condition that takes a value | Preserve both dates and move focus to the first field. |
| Select NULL or NOT_NULL | Notify the condition first. Clear any stored endpoints as a single pair. Disable the range, omit it from the form and return focus to the menu. |
| Parent supplies a locked period | Keep the value. Only a user choice clears it. |
| Read ref.formControl.value | Read local Date carriers or null for each endpoint, even with a transform. The group data-value is their JSON representation. |
| Read form.value | Expect one key. Local untransformed dates use the editor pair. A named zone or a transform registers the source model. No initial model registers as null in these modes. |

The model-facing registry starts at null. Like the Angular connector, it compares each endpoint after treating a missing endpoint as null. Initial `{}` and `{ from: null, to: null }` therefore leave the registry at null. Clearing a populated range publishes the null pair and this becomes the registered value. Supplying another equivalent empty value does not change its shape. The [tests](src/date-range.operator.spec.tsx) also cover parent replacements and a direct clear while locked.

Open `/#operator` and try the reporting period. The menu uses the supplied order. With `autoId="period"` the group, inputs, operator and calendar use `forms-date-range-period` and its `-from`, `-to`, `-operator` and `-panel` suffixes. The ref exposes id1 and id2 for the text fields. The boolean options required, disabled, clearable and hideInlineError accept bare attributes and the strings true and false.

A second TestBed comparison used the same pinned dependencies as the calendar selection probe. It measured the initial form and editor values, both display strings, autoId, data-empty and data-value across six provider zones, three serialization settings and eleven inputs. Empty objects and explicit pairs of nulls produced 34 mismatches out of 198 checks per host before implementing endpoint equality. After the fix all 396 matched on the two host zones. A separate parent-write sequence checked how the connector preserves the last representation through reset.

## Inline and static display

The [v19 view and inline template](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/date-range/src/date-range.component.html#L21-L48) keeps the value readable while the calendar is open.

| Mode | Label and interaction |
| --- | --- |
| Regular | Show the group legend above one frame with both dates. A click on it focuses the start date. The two localized, linked labels stay available to assistive technology. The legacy floatLabel prop has no visual effect. |
| Inline | Use the displayed range or its edit button to open the calendar. Space, Enter, Escape, the last selection and clear preserve keyboard access. The clear button is separate. The two hidden inputs retain the original names and visible day strings for native form submission. |
| Static | Viewed, disabled inline and readonly inline values expose no editing actions. A partial value retains the arrow. |
| Custom templates | Supply renderLabel for the legend or display caption and renderView for the displayed value. Keep a plain label for the accessible name. |
| Validation | Both inputs reference the same message. hideInlineError keeps the description for assistive technology and shows an error icon. |

```tsx
<SdDateRange
  viewed="inline"
  name="period"
  label="Reporting period"
  model={period}
  onModelChange={setPeriod}
  renderLabel={label => <span>{label}</span>}
  renderView={(_, text) => <strong>{text || 'Choose a period'}</strong>}
/>
```

Try the inline example at `/#date-range`. The visible value describes the edit button. The two use sibling elements, so interactive children in renderView retain their own actions. The ref method enterInlineEdit opens this editor only in inline mode. The regular inputs use autocomplete off and a shared validation description. Parent writes and resets follow React state. The time at which the group loses focus comes from the browser focus target, without a delayed timer. The field emits no deferred updates after unmount.
