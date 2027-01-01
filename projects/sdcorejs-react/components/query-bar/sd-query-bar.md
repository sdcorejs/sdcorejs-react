# SdQueryBar

Ported from Angular `sd-query-bar` in `versions/v19/projects/sdcorejs-angular/components/query-bar` at `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`. Status is partial; see [Differences](#differences). `sd-table` uses the same bar for `filter.mode: 'query-bar'`.

One input holds every filter as a chip. Typing lists the fields; picking one adds a chip and opens its editor. The bar emits SD `Filter` objects, so a server can read them as they are.

## Use

```tsx
import { SdQueryBar, type SdQuery, type SdQueryField } from '@sdcorejs/react/components/query-bar';

type Order = { code: string; status: string; total: number; createdAt: string };
const fields: SdQueryField<Order>[] = [
  { key: 'code', label: 'Code', type: 'string' },
  {
    key: 'status',
    label: 'Status',
    type: 'values',
    required: true,
    option: { items: statuses, valueField: 'id', displayField: 'name' },
  },
  { key: 'total', label: 'Total', type: 'number', operators: true },
  { key: 'createdAt', label: 'Created', type: 'date' },
];

export function Orders() {
  const [query, setQuery] = useState<SdQuery<Order>>({ filters: [] });
  return (
    <SdQueryBar
      option={{ fields, showSearch: true, showSavedFilters: true, savedFiltersKey: 'orders', onApply: setQuery }}
    />
  );
}
```

Pass `query` to control the chips from the outside; then keep it in step with `option.onQueryChange`.

## Fields

| Type | Editor | Default operator | Operators with `operators: true` |
| --- | --- | --- | --- |
| `string` | text | `CONTAIN` | contains, equals, not equal, starts with, ends with, empty, not empty |
| `number` | number, or two numbers for `BETWEEN` | `EQUAL` | the six comparisons and `BETWEEN` |
| `boolean` | two choices | `EQUAL` | — |
| `date`, `datetime` | a range, or one date | `BETWEEN` | equals, between, after, before |
| `values` | a checked list (`option.items`: array or loader called once) | `IN` | in, not in, empty, not empty |
| `lazy-values` | a searched list (`option.search`), `views` names restored values | `IN` | in, not in, empty, not empty |

- `operators` can also be a list. Omitted, the chip keeps its default operator.
- `pinned` keeps a chip on the bar, with no remove button. An empty pinned chip says "All" and filters nothing.
- `required` implies `pinned`. An empty required chip says "Select value" and is marked invalid (`aria-invalid`, `aria-describedby` = `invalidHintId`) and Search is disabled. It never offers `NULL` / `NOT_NULL`. The host renders the message.
- `disabled` shows the chip read-only. `group` adds headings to the list.

## Applying

- `applyOn: 'search'` (default): edits wait for Search or Enter. The Search button turns solid while the chips differ from the applied ones.
- `applyOn: 'commit'`: every finished edit applies at once.
- Clear filters applies with both values; with `'search'` it waits while a required field is empty. Required chips keep their value, pinned chips are emptied, the rest go.
- `onClearAll` replaces the built-in clear; the host then writes the new chips. `clearAll()` of the ref removes the chips, keeps the search and applies nothing.
- `onQueryChange` reports every change. `onApply` reports the query to read data with.

## Keyboard

- Typing filters the list. Arrow keys move in it, Enter picks, Escape closes.
- With `showSearch`, Enter on typed text adds it as the keyword chip.
- Backspace in an empty input selects the last chip; a second Backspace removes it.
- Inside an editor, Enter applies and Escape cancels.

## Saved filters

With `showSavedFilters` and `savedFiltersKey`, the bar keeps named queries in this browser under `sd-query-bar:savedFilters:<key>` (records `{ id, name, query }`). The menu opens from the Search button, or from its own button with `applyOn: 'commit'`. Naming a filter and undoing a delete need `SdServicesProvider`; without it saving is disabled.

## Look

- `mode: 'inline'` edits text and number chips on the bar; other types open a popover. `mode: 'popover'` (default) always opens a popover.
- `density: 'compact' | 'comfortable'`, `appearance: 'flush'` (no border inside a card), `showOperatorOnChip`, `showLogicToggle` (AND / OR), `showClearAll`.
- A chip with several values shows the first one and a count, such as `Hà Nội +2`. A long value is cut before the count.
- A number typed on a chip can have a comma or a point as its decimal, as in [SdInputNumber](../../forms/input-number/sd-input-number.md#typing-separators).
- Icons are Lucide.
- The field list, the chip editor and the saved filters open in the browser top layer, so a card or dialog that clips its overflow does not cut them. They stay inside the bar in the DOM.
- On touch screens the box is 44 px high with 32 px chips, like the other editors. ✕ Clear stays in place but hidden while nothing is filtered.

## Differences

- Angular's signals and outputs become props and callbacks. The ref has `query`, `pending()`, `invalidFields()`, `addFilter(field)`, `openField(key)`, `removeFilter(index)`, `clearAll()`, `applySearch()`, `setLogic()` and `focus()`.
- A new chip joins the query when its value is applied. Angular adds the empty chip first.
- `onQueryChange` reports every change, for a controlled bar. Angular calls it together with `onApply`.
- Enter applies the value of a chip. In Angular the value waits until the small window closes.
- The button of a chip says the operator to a screen reader, also when only the value can be seen.
- Lucide icons are the default; Angular uses Material.
- The inline editor edits only text and number chips.

See `src/query-bar.component.spec.tsx` and `../table/src/table-query-bar.spec.tsx` for executable examples.
