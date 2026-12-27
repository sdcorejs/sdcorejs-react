# SdCalendar

Meetings, appointments and leave by month, week, day or as an agenda. The application loads the events and decides about every change.

```tsx
import { SdCalendar, type SdCalendarOption } from '@sdcorejs/react/components/calendar';

const option = useMemo<SdCalendarOption<Meeting>>(
  () => ({
    dataSource: {
      onLoad: async ({ from, to, signal }) => (await api.meetings(from, to, signal)).map(toEvent),
    },
    // Open your own form. Answer the new event, or nothing when the user cancels.
    create: { onCreate: ({ start, end }) => openForm({ start, end }) },
    move: {
      movable: ({ data }) => !data?.locked,
      onMove: ({ event, to, signal }) => api.reschedule(event.id, to, signal).then(() => true),
    },
  }),
  [],
);

<div style={{ height: 640 }}>
  <SdCalendar option={option} onSelect={open} autoId="meetings" />
</div>;
```

An event has `id`, `title`, `start`, `end`, and may have `allDay`, `color` (a color of the library or of CSS), `occurrence` and `data`. Without `create` or `move` the calendar shows nothing about them.

Give the parent a height. Without one the hours scroll in 620px.

## Loading

`onLoad({ from, to, view, signal })` runs at the start, for other days, for another `option` object and after `reload()`. `from` and `to` are `'yyyy/MM/dd'`, both included. It can answer more than that: the calendar shows what falls in the days on screen.

- **Keep `option` stable** with `useMemo` or outside the component. A new object loads again.
- A later load aborts `signal`, and an old answer is dropped.
- A failed load shows a message with a button to try again. The text of the error is never shown.
- An event without a name or with the id of another one is an error for all. One with an unreadable time is left out, with a warning in the console.
- Nothing can be created or moved while a load runs.

## Creating

In the week and the day: draw over the hours with the mouse, or click, tap or press Enter for one slot. `creatable(range)` is asked while drawing and once more before `onCreate`. The dashed block stays until `onCreate` answers.

## Moving

In the week and the day: drag an event, drag its lower edge, or use Alt with the arrow keys. On a touch screen a press of 400ms lifts it. The event waits at its new place until `onMove` answers:

| Answer | What happens |
| --- | --- |
| `true` or nothing | The event stays there. `onMove` of the component is called. |
| `false` | It goes back with a message. `onMoveError` gets `reason: 'rejected'`. |
| `'cancel'` | It goes back without a message, for example when the user closed your question. |
| An error | As `false`, with `reason: 'error'` and the error. |

`request.source` says what started it: `'drag'`, `'resize'`, `'keyboard'` or `'api'`. `request.signal` is aborted when the answer does not count any more. That does not undo what the backend has done.

To undo an accepted move, call `ref.current.move(request.event.id, request.from)`.

An event with `occurrence` belongs to a series. A move asks first whether it is for this event, for this and the following ones, or for all, and `request.scope` has the answer. After the last two the calendar loads again. It does not work out rules: `onLoad` answers each occurrence with an id of its own.

## Dates

- Values are read in the time zone of `SdCoreProvider`. A text without a zone keeps its digits.
- The end of an event with hours is not part of it. The end of an all-day event is its last day.
- The calendar writes `'yyyy/MM/dd HH:mm:ss'`, and `'yyyy/MM/dd'` for all-day events. With `transform` it writes the instant.

## Props

| Prop | Default | Meaning |
| --- | --- | --- |
| `option` | – | `dataSource`, `create`, `move`. |
| `view`, `onViewChange` | `'week'` | `'month'`, `'week'`, `'day'` or `'agenda'`. |
| `date`, `onDateChange` | today | The day that is shown. |
| `selectedId`, `onSelectedIdChange` | – | `null` when the event is not loaded any more. |
| `views` | all four | What the switch offers, in this order. |
| `step` | 30 | Minutes of a slot: 5, 10, 15, 20, 30 or 60. |
| `firstDayOfWeek` | 1 | 0 is Sunday. |
| `hideWeekends` | `false` | For the week and the month. |
| `workingHours` | Monday to Friday, 08:00–12:00 and 13:00–17:30 | Other hours are shaded. `null` shades none. |
| `holidays` | – | `off` shades the day, `observance` only shows its name. |
| `minDate`, `maxDate` | – | Days outside can not be changed. `'TODAY'` is possible. |
| `scrollTime` | first working hour | Where the hours open. |
| `agendaDays` | 14 | 1 to 62. |
| `dimPast` | `false` | Fades events that have ended. |
| `transform` | – | `'ISOString'` or `'UTCString'`. |
| `disabled`, `readonly` | `false` | `readonly` still allows to select. |
| `ariaLabel` | translated | Name of the region. |
| `autoId` | – | `data-autoid="components-calendar-<autoId>"`, and `…-event-<id>` for an event. |
| `onSelect`, `onRangeChange`, `onMove`, `onMoveError`, `onLoadError` | – | See above. `onRangeChange` also runs at the start. |
| `renderEvent`, `renderDayCell`, `renderAgendaItem`, `renderEmpty` | – | Content of an event, of a day of the month, of a third column of the agenda, and of an empty agenda. |

Without the value of a pair, such as `view`, the calendar keeps it itself. The ref has `reload()` and `move(id, to)`.

`<SD_CALENDAR_CONFIGURATION value={{ step: 15, holidays }}>` gives the defaults of the application for `firstDayOfWeek`, `step`, `workingHours`, `holidays` and `scrollTime`, also to `SdScheduler`.

## Keys

| Where | Keys |
| --- | --- |
| Hours | Arrows for the slot and the day, Home and End for the working hours, Page Up and Page Down for the week, T for today, Enter to create |
| Event | Enter to select, Escape back to the hours. Alt + Up or Down moves it, Alt + Shift + Up or Down changes its end, Alt + Left or Right moves it by a day. |
| Month | Arrows, Home, End, Page Up and Page Down, with Shift for a year. Enter opens the day. |

## Small screens

Below 600px of its own width the calendar draws the week as one day with a strip of seven days, and the hours can be swiped by day. `view` stays `'week'`, while `onLoad` gets one day. The month shows dots.

## Colors

`--sd-calendar-line`, `--sd-calendar-line-half`, `--sd-calendar-off-hours`, `--sd-calendar-now` and `--sd-calendar-today` for the hours, `--sd-calendar-hour-height`, `--sd-calendar-gutter-width` and `--sd-calendar-event-radius` for sizes.

## Contract

Source [Angular v19 calendar](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/calendar).

| Angular | React |
| --- | --- |
| The inputs | Props of the same names. |
| `[(view)]`, `[(date)]`, `[(selectedId)]` | The value and `onViewChange`, `onDateChange`, `onSelectedIdChange`. |
| `(sdSelect)`, `(sdRangeChange)`, `(sdMove)`, `(sdMoveError)`, `(sdLoadError)` | `onSelect`, `onRangeChange`, `onMove`, `onMoveError`, `onLoadError` |
| `sdCalendarEventTemplate`, `sdCalendarDayCellTemplate`, `sdCalendarAgendaItemTemplate`, `sdCalendarEmptyTemplate` | `renderEvent`, `renderDayCell`, `renderAgendaItem`, `renderEmpty` |
| `SD_CALENDAR_CONFIGURATION` as a token | A context that is used as provider. |
| `reload()`, `move()` | Same methods on the ref. |

No rules of repetition, no dragging in the month or of all-day events, no list that only draws what is on screen.

## Status

The [component tests](src/calendar.component.spec.tsx) and the [browser checks](../../../../e2e/planning.spec.ts) cover the behavior. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#planning). Firefox, Safari, phones and screen readers have not been tested.
