# SdDispatchBoard

Jobs that wait beside the scheduler of the vehicles, teams or rooms that take them. The user picks a job and then a free place.

```tsx
import { SdDispatchBoard, type SdDispatchOption } from '@sdcorejs/react/components/dispatch-board';

const option = useMemo<SdDispatchOption<Order, Trip, Vehicle>>(
  () => ({
    dataSource: {
      onLoad: ({ from, to, resourceIds, signal }) => api.trips(from, to, resourceIds, signal),
    },
    assignable: (job, { data }) =>
      job.data!.weight <= data!.payload || `takes ${data!.payload} t, the job has ${job.data!.weight} t`,
    capacity: (vehicle, trips) => ({ used: trips.length, max: 6, unit: 'trips' }),
    // Answer the new event of the scheduler.
    onAssign: (job, slot, signal) => api.assign(job.id, slot, signal),
    onUnassign: (event, signal) => api.unassign(event.id, signal),
  }),
  [],
);

<div style={{ height: 640 }}>
  <SdDispatchBoard resources={vehicles} queue={orders} option={option} autoId="day" />
</div>;
```

It needs `SdServicesProvider`, since it asks before it takes a job back.

A job has `id` and `title`, and may have `description`, `badges` (two are shown), `duration` in minutes, `locked` and `data`. Resources and events are those of [SdScheduler](../scheduler/sd-scheduler.md).

## Placing a job

1. Pick it with a click, a tap or Enter. Picking it again or Escape stops.
2. Choose a free place in a row of the scheduler. With `duration` the event gets that length. Rows that `assignable` refuses take nothing and say why.
3. `onAssign(job, slot, signal)` decides.

| `onAssign` answers | What happens |
| --- | --- |
| An event | It is shown, and the job leaves the queue. |
| `true` or nothing | The job leaves the queue, and the scheduler loads again. |
| `false` | A message with a button to try again. `onAssignError` gets `reason: 'rejected'`. |
| `'cancel'` | Nothing changes, and there is no message. |
| An error | As `false`, with `reason: 'error'` and the error. |

With `suggest(job, signal)` each job has a "⋯" menu with the places that the application proposes: `{ resourceId, start, end, note }`. Shift + F10 opens it.

`onUnassign(event, signal)` lets the user take a job back with Delete on its event. The board asks first. The answer is the job, which goes to the top of the queue, or `true`, after which a queue with a data source loads again. Without `onUnassign` nothing can be taken back.

`move` goes to the scheduler, for dragging events that are there already.

One of these waits at a time. A new `option` or other `resources` abort its `signal`.

## The queue

`queue` holds the jobs, and the search looks in their titles and descriptions. An accepted job leaves the list on the board until `queue` has other ids, so update your data in `onAssigned`.

A longer queue comes from `option.queue.onLoad({ cursor, pageSize, keyword, signal })`, which answers `{ items, nextCursor, total }`.

## Load of a resource

`capacity(resource, events)` answers `{ used, max, unit }` for the events on screen, or `null` for no bar. From 90% on it says "Near capacity", and above 100% "Over capacity".

## Props

| Prop | Default | Meaning |
| --- | --- | --- |
| `resources`, `option` | – | See above. Keep `option` stable. |
| `queue` | – | The jobs, without `option.queue`. |
| `keyword`, `onKeywordChange` | `''` | Text of the search. |
| `date`, `onDateChange`, `view`, `onViewChange`, `views` | today, `'day'` | Those of the scheduler. |
| `queueWidth` | 300 | Pixels, from 900px of width on. |
| `hideCapacity` | `false` | Without the bars. |
| `disabled`, `readonly` | `false` | `readonly` still allows to look for jobs and to choose events. |
| `ariaLabel` | translated | Name of the region. |
| `headingLevel` | `3` | Level of the name of the queue: 2, 3 or 4. |
| `autoId` | – | `data-autoid="components-dispatch-board-<autoId>"`, `…-job-<id>` for a job. The scheduler gets `<autoId>-schedule`. |
| `onSelect` | – | `{ kind: 'job' \| 'event', item }` |
| `onPlacementChange`, `onAssigned`, `onAssignError`, `onUnassigned`, `onLoadError` | – | What happened. |
| `renderJob`, `renderEvent`, `renderResource` | – | Content of a card, of an event and of the name of a resource. |

The ref has `reload()`, `place(jobId)`, `assign(jobId, slot)` and `unassign(eventId)`.

## Keys

| Where | Keys |
| --- | --- |
| Queue | One stop for Tab. Up, Down, Home and End go from card to card, Enter picks, Shift + F10 opens the menu. |
| Scheduler | Enter puts the job at the cursor. Delete takes an event back. |
| Everywhere | Escape stops placing. |

## Small screens

Below 900px of its own width a button opens the queue above the scheduler. Picking a job closes it.

## Contract

Source [Angular v19 dispatch board](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/dispatch-board).

| Angular | React |
| --- | --- |
| The inputs | Props of the same names. |
| `[(keyword)]`, `[(date)]`, `[(view)]` | The value and `onKeywordChange`, `onDateChange`, `onViewChange`. |
| `(sdSelect)`, `(sdPlacementChange)`, `(sdAssigned)`, `(sdAssignError)`, `(sdUnassigned)`, `(sdLoadError)` | `onSelect`, `onPlacementChange`, `onAssigned`, `onAssignError`, `onUnassigned`, `onLoadError` |
| The templates of a job, an event and a resource | `renderJob`, `renderEvent`, `renderResource` |
| `reload()`, `place()`, `assign()`, `unassign()` | Same methods on the ref. |

Different on purpose:

- Dates are written in the language of the user. Angular writes the day before the month in every language.
- After a job was taken back the focus goes to its card when it would be lost.
- Escape while placing a job does not close a dialog around the board.
- A job that was placed again after a failure is on the scheduler at once.

A job can not be dragged from the queue to the scheduler.

## Status

The [component tests](src/dispatch-board.component.spec.tsx) and the [browser checks](../../../../e2e/planning.spec.ts) cover the behavior. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#planning). Firefox, Safari, phones and screen readers have not been tested.
