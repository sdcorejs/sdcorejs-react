# SdTimeline

Show what happened to one record: comments, changes of fields and events, by day.

```tsx
import { SdTimeline, type SdTimelineItem, type SdTimelineOption } from '@sdcorejs/react/components/timeline';

const items: SdTimelineItem[] = [
  {
    id: 'c1',
    at: '2026-11-08T03:20:00Z',
    actor: { name: 'Lee Minh' },
    source: 'Web',
    content: { layout: 'comment', data: { text: 'The customer wants it in the afternoon.' } },
  },
  {
    id: 'u1',
    at: '2026-11-08T01:00:00Z',
    content: {
      layout: 'change',
      data: { title: 'updated the order', changes: [{ label: 'Note', from: 'morning', to: 'afternoon' }] },
    },
  },
];

<SdTimeline items={items} autoId="order" />;
```

## Entries

| `content.layout` | `content.data` | Look |
| --- | --- | --- |
| `comment` | `text`, `edited` | In a frame, since a person wrote it. More than three lines fold. |
| `change` | `title`, `changes`, `badge`, `note` | One row for each field with the old and the new value. More than three rows fold. |
| `event` | `title`, `badge`, `note` | One line, with the note below it. |

A value is a text, a number, `{ badge }` or `null`, which shows a dash. Numbers follow the language of the user.

`at` is an instant: an ISO text, a number or a `Date`. The component shows it in the time zone of `SdCoreProvider`. An entry of today that is less than an hour old says "3 min ago", and the text keeps up while the page is open. The full time is in the tooltip.

With `actor` the marker is an avatar. Without one it is `icon`, in `color`.

The component keeps the order of the entries. It adds a heading at each change of the day. `groupBy="none"` leaves the headings out and shows the full date in each entry.

## Pages from a backend

```tsx
const option = useMemo<SdTimelineOption>(
  () => ({
    pageSize: 20,
    dataSource: {
      onLoad: ({ cursor, pageSize, signal }) => api.activity(orderId, { cursor, pageSize, signal }),
    },
  }),
  [orderId],
);
const timeline = useRef<SdTimelineRef>(null);

<SdTimeline ref={timeline} option={option} onLoadError={report} />;
<SdButton title="Refresh" onClick={() => timeline.current?.reload()} />;
```

`onLoad` answers `{ items, nextCursor }`. `nextCursor: null` ends the list. A new `option` object starts over, so keep it stable.

`loadMore: 'auto'` loads the next page when its end comes near. The button stays for the keyboard. `reload()` keeps the entries until the first page is here again and cancels a running load through `signal`.

A failed load shows a message with a button to try again. The entries that are here stay.

## Props

| Prop | Default | Meaning |
| --- | --- | --- |
| `items` | – | Entries to show. Ignored together with `option`. |
| `option` | – | `dataSource.onLoad`, `pageSize` (20) and `loadMore` (`'button'` or `'auto'`). |
| `groupBy` | `'day'` | `'day'` or `'none'`. |
| `size` | `'md'` | `'sm'` is for side columns and drawers. It leaves out `source`. |
| `headingLevel` | `3` | Level of the day headings: 2, 3 or 4. |
| `emptyText`, `ariaLabel` | translated | Text of an empty timeline, name of the region. |
| `autoId` | – | `data-autoid="components-timeline-<autoId>"`. |
| `renderContent(item)` | – | Takes the place of the body. The marker and the first line stay. |
| `renderActions(item)` | – | The end of the first line, for example a menu. It shows on hover and focus, and always on a touch screen. |
| `renderEmpty()` | – | Takes the place of the icon and the text of an empty timeline. |
| `onLoadError(error)` | – | `onLoad` failed. |

The ref has `reload()` and `loadMore()`.

## Contract

Source [Angular v19 timeline](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/timeline).

| Angular | React |
| --- | --- |
| `items`, `option`, `groupBy`, `size`, `emptyText`, `ariaLabel`, `autoId`, `headingLevel` | Same names. |
| `(sdLoadError)` | `onLoadError` |
| `sdTimelineItemContent`, `sdTimelineItemActions`, `sdTimelineEmpty` | `renderContent`, `renderActions`, `renderEmpty` |
| `reload()`, `loadMore()` | Same methods on the ref. |
| The icon of an entry is a name. | A name or a node. |

A list that loads by itself is an ordinary list here, in place of the `feed` role, whose keys (Page Up and Page Down) Angular does not handle.

## Status

The [component tests](src/timeline.component.spec.tsx) and the [browser checks](../../../../e2e/planning.spec.ts) cover the behavior. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#planning). Firefox, Safari, phones and screen readers have not been tested.
