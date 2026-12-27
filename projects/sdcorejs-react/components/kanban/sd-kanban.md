# SdKanban

Cards in columns by status. The user moves a card to another column, and the application decides about it.

```tsx
import { SdKanban, type SdKanbanColumn, type SdKanbanOption } from '@sdcorejs/react/components/kanban';

const columns: SdKanbanColumn[] = [
  { id: 'open', label: 'Open', color: 'info' },
  { id: 'doing', label: 'In progress', color: 'warning' },
  { id: 'done', label: 'Done', color: 'success' },
];
const option: SdKanbanOption<Ticket> = {
  move: {
    droppable: ({ from, to }) => flow[from.id].includes(to.id),
    onMove: ({ card, to, signal }) => api.moveTicket(card.id, to.columnId, signal).then(() => true),
  },
};

<SdKanban
  columns={columns}
  items={tickets.map((ticket) => ({
    id: ticket.key,
    columnId: ticket.state,
    title: ticket.subject,
    data: ticket,
  }))}
  option={option}
  onSelect={({ data }) => open(data!)}
  autoId="tickets"
/>;
```

A board that only shows cards has `option={{}}`, best as a constant outside the component.

## Cards of the application

`items` has all cards. Their order is the order in each column. The search looks in `searchText`, or in `title`.

A card that was moved stays in its new column as long as `items` has the same cards in the same columns, also when it is a new array. Other cards or columns replace what the board has, and cancel a move that waits. So update your data in `onMove`, or leave it.

Two cards with the same id, a card without a title or of a column that is not there, and two columns with the same id are an error for the whole board.

## Cards from a backend

```tsx
const option = useMemo<SdKanbanOption<Order>>(
  () => ({
    pageSize: 20,
    dataSource: {
      onLoad: async ({ columnId, cursor, pageSize, keyword, signal }) => {
        const page = await api.orders({ status: columnId, cursor, pageSize, q: keyword }, signal);
        return {
          items: page.rows.map((order) => ({ id: order.code, columnId, title: order.code, data: order })),
          nextCursor: page.next,
          total: page.total,
          summary: money(page.sum),
        };
      },
    },
  }),
  [],
);
```

- Each column loads its own pages. One that is folded away loads when it is opened.
- `nextCursor: null` ends a column. `total` and `summary` count from the first page only. Without `total` the heading says "20+".
- `loadMore: 'auto'` loads the next page when the end of a column comes near. The button stays for the keyboard.
- The text of the search goes to `onLoad` after 300ms. The board does not filter then.
- Another `option` object loads the columns again, so keep it stable. `reload(columnId)` does the same for one column, and its cards stay until the answer is here.
- A card can not go to a column whose first page is not here yet.
- An accepted card goes to the top of its new column, and both totals change. Nothing is loaded for it.
- A failed page shows a message in its column with a button to try again.

## Moving

| `option.move` | Default | Meaning |
| --- | --- | --- |
| `onMove(request)` | – | Decides. |
| `movable` | `true` | Whether a card can go. |
| `droppable` | `true` | Whether a column takes a card of another one. Asked at the start of a drag, for the menu and the keys, and once more before `onMove`. Call no backend here. |
| `reorder` | `false` | Cards have an order in a column. |

`request` has `card`, `from`, `to`, `source` and `signal`. With `reorder`, `to.index` is the new place and `to.beforeId` the card after it. `beforeId: null` is the end of the cards that are here, so with more pages the server decides.

| `onMove` answers | What happens |
| --- | --- |
| `true` or nothing | The card is in its new place. `onMove` of the component is called. |
| `false` | It stays, with a message on it. `onMoveError` gets `reason: 'rejected'`. |
| `'cancel'` | It stays without a message, for example when the user closed your question. |
| An error | As `false`, with `reason: 'error'` and the error. |

One move waits at a time. `signal` is aborted by other cards, columns or options, by `disabled` and `readonly`, and when a column of the move loads again.

To undo an accepted move, call `ref.current.move(request.card.id, { columnId: request.from.columnId })`.

## Props

| Prop | Default | Meaning |
| --- | --- | --- |
| `columns` | – | `id`, `label`, `color`, `prefixIcon`, `disabled` (takes and gives no cards) and `summary` (a second line). |
| `option` | – | `dataSource`, `pageSize` (20), `loadMore` (`'button'` or `'auto'`) and `move`. |
| `items` | – | The cards, without a data source. |
| `keyword`, `onKeywordChange` | `''` | Text of the search. Works with a field of your own. |
| `searchable` | `false` | Shows a field for it. |
| `collapsible` | `true` | Columns can be folded away. |
| `collapsedColumns`, `onCollapsedColumnsChange` | `[]` | Their ids. |
| `selectedId`, `onSelectedIdChange` | – | `null` when the card is gone. |
| `disabled`, `readonly` | `false` | `readonly` still allows to select, search and fold. |
| `ariaLabel` | translated | Name of the region. |
| `headingLevel` | `3` | Level of the names of the columns: 2, 3 or 4. |
| `autoId` | – | `data-autoid="components-kanban-<autoId>"`, `…-column-<id>` and `…-card-<id>`. |
| `onSelect(card)` | – | A card was chosen, also the selected one. |
| `onMove(request)`, `onMoveError(error)`, `onLoadError(error)` | – | See above. |
| `renderCard(context)` | – | Content of a card. **It is inside a button**, so it has no buttons, links or fields. |
| `renderCardActions(context)` | – | Buttons below the content. |
| `renderColumn(context)`, `renderColumnActions(context)` | – | The heading of a column, and buttons beside it. |

Without the value of a pair, such as `selectedId`, the board keeps it itself.

The ref has `move(cardId, { columnId, beforeId })`, `reload(columnId)`, `loadMore(columnId)` and `pendingId`, the card whose move waits.

## Keys and touch

| Keys | |
| --- | --- |
| Enter, Space | Select the card. |
| Escape | No selection. |
| Alt + Left or Right | To the next open column that takes the card. |
| Alt + Up or Down | One place up or down, with `reorder`. |

Each card has a "⋯" menu with the same moves. On a touch screen a press of 400ms lifts a card, and a swipe scrolls the board.

## Look

Columns are 280px wide or more, and 260px below 600px of the board's own width. The board scrolls sideways. `--sd-kanban-lane-bg`, `--sd-kanban-lane-target-bg`, `--sd-kanban-lane-target-border`, `--sd-kanban-card-border` and `--sd-kanban-card-hover-border` change its colors.

## Contract

Source [Angular v19 kanban](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/kanban).

| Angular | React |
| --- | --- |
| The inputs | Props of the same names. |
| `[(keyword)]`, `[(collapsedColumns)]`, `[(selectedId)]` | The value and `onKeywordChange`, `onCollapsedColumnsChange`, `onSelectedIdChange`. |
| `(sdSelect)`, `(sdMove)`, `(sdMoveError)`, `(sdLoadError)` | `onSelect`, `onMove`, `onMoveError`, `onLoadError` |
| `sdKanbanCardTemplate`, `sdKanbanCardActionsTemplate`, `sdKanbanColumnTemplate`, `sdKanbanColumnActionsTemplate` | `renderCard`, `renderCardActions`, `renderColumn`, `renderColumnActions` |
| `move()`, `reload()`, `loadMore()`, `pendingId()` | The same on the ref. `pendingId` is a value. |

Different on purpose:

- In Angular every new `items` array replaces the cards. A component of React often makes a new array when it draws, so only other places count here.
- While a card is dragged with `reorder`, it stays pale in its old place and a line shows the new one. In Angular the other cards make room.
- A drop on a column that does not take the card is said aloud. Angular has the words for it, but keeps the message before it.

No rows across the columns, no limits for a column, and no list that only draws what is on screen: load long columns in pages.

## Status

The [component tests](src/kanban.component.spec.tsx) and the [browser checks](../../../../e2e/planning.spec.ts) cover the behavior. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#planning). Firefox, Safari, phones and screen readers have not been tested.
