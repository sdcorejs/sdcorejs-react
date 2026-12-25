# SdScheduler

Rooms, vehicles or people in rows, and their events along a day, a week or a month. It shares events, dates, creating and moving with [SdCalendar](../calendar/sd-calendar.md).

```tsx
import { SdScheduler, type SdSchedulerOption } from '@sdcorejs/react/components/scheduler';

const rooms = [
  { id: 'lotus', title: 'Lotus', description: '12 seats', group: 'Floor 1', icon: 'meeting_room' },
  { id: 'orchid', title: 'Orchid', description: '6 seats', group: 'Floor 1', icon: 'meeting_room' },
];

const option = useMemo<SdSchedulerOption<Booking, Room>>(
  () => ({
    dataSource: {
      onLoad: ({ from, to, resourceIds, signal }) => api.bookings(from, to, resourceIds, signal),
    },
    create: { onCreate: ({ start, end, resource }) => openForm({ start, end, resource }) },
    move: {
      droppable: ({ event, resource }) => event.data!.people <= resource.data!.seats,
      onMove: ({ event, to, signal }) => api.move(event.id, to, signal).then(() => true),
    },
  }),
  [],
);

<div style={{ height: 600 }}>
  <SdScheduler option={option} resources={rooms} resourceLabel="Rooms" autoId="rooms" />
</div>;
```

An event has a `resourceId` in addition to what an event of the calendar has. Resources with the same `group` stand together, and their group can be folded away. `workingHours` of a resource goes before the one of the scheduler.

Give the parent a height. Without one the rows scroll in 640px. Up to about 150 resources stay quick.

## Loading

As in the calendar. `onLoad` also gets `resourceIds`, and runs again when the ids of `resources` change. Without resources it does not run. An event of a resource that is not there is left out, with a warning in the console.

## Creating

In every view, along one row: draw with the mouse, or click, tap or press Enter for one slot. The day makes slots of `step` minutes, the week and the month whole days. `creatable` also gets the resource.

## Moving

Drag an event along its row or to another one, drag its end, or use Alt with the arrow keys. What `onMove` answers means the same as in the calendar.

- `axis: 'time'` keeps the resource, and `axis: 'resource'` keeps the time.
- `droppable({ event, to, resource })` says whether a resource takes the event there. It is asked often while dragging, so it answers at once and calls no backend. A row that refuses is striped, and Alt with the arrow keys goes past it.
- In the week and the month only all-day events have an end that can be dragged.
- An accepted move into a group that is folded away opens it, and one to a day that is not on screen shows that day.

Because `droppable` is also asked for `move()`, an undo fails when the old place refuses the event.

## One cell for each day

`renderCell` replaces the events of the week and the month by one cell for each resource and day, for example for a time sheet. A cell with events calls `onCellSelect`, and an empty one creates a day. Nothing can be moved there. `cellViews={['month']}` leaves the week as it is.

```tsx
<SdScheduler
  option={option}
  resources={people}
  view="month"
  renderCell={({ events, off }) => events[0]?.data?.code ?? (off ? '–' : '')}
  onCellSelect={({ resource, date }) => openDay(resource, date)}
/>
```

## Props

Those of the calendar without `agendaDays`, `renderDayCell` and `renderAgendaItem`, and:

| Prop | Default | Meaning |
| --- | --- | --- |
| `resources` | – | The rows, in this order. |
| `resourceLabel` | translated | Heading of the resources. |
| `view`, `views` | `'day'` first | `'day'`, `'week'` and `'month'`. |
| `renderEvent` | – | Content of an event. `compact` means that there is room for a color only. |
| `renderResource` | – | Content of the heading of a row, for example with its load. |
| `renderCell`, `cellViews`, `onCellSelect` | – | See above. |
| `renderEmpty` | – | In place of "No resources". |
| `autoId` | – | `data-autoid="components-scheduler-<autoId>"`, and `…-event-<id>` for an event. |

The ref has `reload()` and `move(id, { start, end, resourceId })`. Without `resourceId` the event keeps its row.

`SD_CALENDAR_CONFIGURATION` gives the defaults here as well.

## Keys

| Where | Keys |
| --- | --- |
| Rows | Left and Right for the slot or the day, Up and Down for the resource, Home and End for the working hours, Page Up and Page Down for other days, T for today, Enter to create, Alt + Enter to fold a group |
| Event | Enter to select, Escape back to the rows. Alt + Left or Right moves it in time, Alt + Shift + Left or Right changes its end, Alt + Up or Down moves it to the next resource that takes it. |

## Small screens

Below 600px of its own width the names of the resources take 120px, and the switch of the views has a line of its own. On a touch screen one finger scrolls, a tap creates, and a press of 400ms lifts an event.

## Sizes

`--sd-scheduler-resource-width` (240px), `--sd-scheduler-hour-width` (80px), `--sd-scheduler-day-min-width` (120px), `--sd-scheduler-month-day-min-width` (28px), `--sd-scheduler-group-height` (32px) and `--sd-scheduler-event-radius` (6px), set on the scheduler or above it. Give the widths in `px`. The colors are those of the calendar.

## Contract

Source [Angular v19 scheduler](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/scheduler).

| Angular | React |
| --- | --- |
| The inputs | Props of the same names. |
| `[(view)]`, `[(date)]`, `[(selectedId)]` | The value and `onViewChange`, `onDateChange`, `onSelectedIdChange`. |
| `(sdSelect)`, `(sdRangeChange)`, `(sdMove)`, `(sdMoveError)`, `(sdLoadError)`, `(sdCellSelect)` | `onSelect`, `onRangeChange`, `onMove`, `onMoveError`, `onLoadError`, `onCellSelect` |
| `sdSchedulerEventTemplate`, `sdSchedulerResourceTemplate`, `sdSchedulerEmptyTemplate` | `renderEvent`, `renderResource`, `renderEmpty` |
| `sdSchedulerCellTemplate` and its `views` | `renderCell` and `cellViews` |
| `reload()`, `move()` | Same methods on the ref. |

No list that only draws what is on screen, no hours in the week, no dragging of the start of an event, and none between two schedulers.

## Status

The [component tests](src/scheduler.component.spec.tsx) and the [browser checks](../../../../e2e/planning.spec.ts) cover the behavior. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#planning). Firefox, Safari, phones and screen readers have not been tested.
