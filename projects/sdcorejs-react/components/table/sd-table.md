# SdTable

## P06-001 contract and dependencies

Compared with `sd-table` in `versions/v19/projects/sdcorejs-angular/components/table` at `81176b46ae4ce4642163adc8b62b9a67483c4be8`. Both secondary packages resolve through `index.ts`. Status is partial. Paths in the matrix start at Angular's `src/`.

| Source | React boundary and behavior | Checks or open work |
| --- | --- | --- |
| `table.component.ts`, `models/table-option.model.ts` | Required `option: SdTableOption<T>`. Local `items()` returns rows synchronously or asynchronously. Server `items(request, pagingReq)` returns a page. `autoId` scopes the host. | Load once per source, ignore old responses, reset on replacement. |
| `models/table-column.model.ts`, `directives/sd-table-{cell,title}-def.directive.ts` | Typed nested fields. Header and cell `templateRef` become render functions. Transform is separate from raw values. | Check zero, false, missing, custom headers and cells. Lookup, badges and grouped headers remain open. |
| `configurations/table.configuration.ts`, `services/table-local/`, `table.component.html` | Filter first, stable sort with empty values last, slice last. Both `sort.enable` and `sortable` required. Default size 20, choices 20/50/100/200. | Verify page reset and input immutability. |
| `services/table-filter/`, `services/table-query-bar/`, `services/table-saved-filters/` | Server `onFilter(request, { searchValid })` prepares a request before the loader. Page numbers start at zero. SD orders use ASC/DESC. Default operators follow Angular. | [Filters](#filters) were ported again at `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`. |
| `services/table-paging/unknown-total.util.ts` | Explicit `paginate.total: 'unknown'` requires `hasMore`. Discard lookahead, stop on empty. | Check malformed results and avoid inferred totals. |
| `models/table-item.model.ts`, `services/table-selection/` | Primitive `rowKey` field or row object identity. `selector.visible` opts in. Checkbox or single radio. `onSelect(row, selected)` and `onSelectAll(selected)` are separate. | Verify disabled rows, defaults, preservation across pages and fresh objects. |
| `table.component.read-state.spec.ts`, `../../utilities/read-state/` | `onReadStateChange` reports TABLE snapshots. Only errors carry the original exception. Hide stale rows after failure. `hideReadError` suppresses the error UI. | Retry replays the failed snapshot. Verify race and unmount cleanup. |
| `models/table-command.model.ts`, `table.component.scss` | Command callbacks receive row data. Ant Table owns layout, with SD buttons, fields and pager controls. | Horizontal overflow on small screens unless [phone cards](#phone-cards) are configured. Resizing, persisted settings, grouping, editing, exporting and tree rows remain open. |

The public models use React render types and `@sdcorejs/utils/models`. Private processing receives immutable inputs and creates the SD request and local page. The request hook owns loading, failure and invalidation. The adapter renders a controlled Ant Design 6 Table without a second sort or pagination pass. Applications own the loader and row persistence.

## Use

```tsx
import { SdTable, type SdTableOption } from '@sdcorejs/react/components/table';

type Person = { id: number; name: string; active: boolean };
const people: Person[] = [
  { id: 0, name: 'Minh', active: true },
  { id: 1, name: 'Alex', active: false },
];
const option: SdTableOption<Person> = {
  type: 'local',
  rowKey: 'id',
  items: () => people,
  sort: { enable: true },
  paginate: { pageSize: 20 },
  selector: { visible: true, preserveSelection: true },
  columns: [
    { type: 'string', field: 'name', title: 'Name', sortable: true },
    { type: 'boolean', field: 'active', title: 'Active' },
  ],
};
export function People() {
  return <SdTable option={option} autoId="people" />;
}
```

Keep the option stable across renders. A new option starts a new read and resets sort, paging and selection. Supply a unique primitive `rowKey` for pages that return fresh row objects. Use `type: 'server'` and supply `items: async (filter, paging) => …` returning `{items, total}` or set `paginate.total` to `'unknown'` and return `{items, hasMore}`. Sort and filter before slicing on the server. Neither source mutates input rows. A duplicate key, malformed result or rejected read surfaces as a retryable error.

The `SdTableRef<Person>` exposes the page's `dataItems`, `selectedItems`, `readState`, `getFilterRequest()`, `clearFilter()`, `setFilter(value?)`, `reload()`, `reloadFirstPage()` and `retryRead()`. Reload methods schedule a React update and return void. Use `onReadStateChange` for accepted results.

### Filters

Ported from Angular `sd-table` at `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`. Columns filter without a `filter` option. `filter.disabled` removes every filter control.

```tsx
const option: SdTableOption<Order> = {
  type: 'server',
  items: (request, paging) => api.orders(paging),
  columns,
  filter: {
    mode: 'search-bar', // or 'query-bar'
    applyOn: 'commit', // or 'search'
    savedFilters: { key: 'orders' },
    search: {
      containFields: ['code', 'customer.name'],
      equalFields: ['phone'],
      placeholder: 'Code, customer or phone',
      filters: [
        { field: 'region', title: 'Region', type: 'values', required: true, option: { items: regions, valueField: 'id', displayField: 'name' } },
        { field: 'createdAt', title: 'Created', type: 'daterange' },
      ],
    },
  },
};
```

**Two forms.**

- `'search-bar'` (default) shows the keyword and the fields of `search.filters` above the table, and a filter under each column title.
- `'query-bar'` puts every filter into one input with chips (`sd-query-bar`). Each filterable column gets a funnel icon in its header. The icon opens the chip of that column.
- `hideInlineFilter` hides the filters under the titles in the search bar. `'auto'` hides them on 10 rows or fewer, unless one of them filters.
- `queryBar.editor` picks `'inline'` (default) or `'popover'` editing. `queryBar.pinned` gives fields a chip from the start. `queryBar.exclude` keeps fields out of the list.

**When filters apply.**

- `applyOn: 'commit'` (default) applies a pick, Enter, or leaving a text field. Leaving a text field stores the value without reading.
- `applyOn: 'search'` waits for the Search button or Enter in the keyword.
- A search bar with no row of fields, and phone cards, always use `'commit'`.

**Fields.**

- `search.filters` fields can be `string`, `number`, `boolean`, `date`, `datetime`, `daterange`, `values`, `lazy-values` or `custom` (`filterDef`).
- `required` fields must have a value before the table reads. Until then the table shows "Select <field> to view data". `onFilter` receives `{ searchValid: false }` and `items()` is not called.
- `invisible` hides a field at first. `hidden` hides it for good, but its value still filters. `disabled` shows it read-only.
- "Clear filters" brings fields back to their `default`. It keeps required values, and fields the application owns (`hidden` or `disabled`).

**Columns.**

- Column types `string`, `number`, `boolean`, `date`, `datetime`, `time`, `values` and `lazy-values` each have a filter.
- `filter.type` picks `split-number` for numbers, and `daterange` (default), `date` or `split-date` for dates.
- `filter.operator` offers a choice of operator. `filter.default` and `filter.operator.default` set the start values.
- `filter.filterDef` renders a custom control. `filter.onChange` reports each committed value.

**Saved filters.** `savedFilters.key` keeps named filters in this browser under `sd-table:savedFilters:<key>`. The menu opens from the Search button, or from its own button when filters apply on commit. Naming a filter and undoing a delete need `SdServicesProvider`.

**Request.** A server loader receives `request.search` (`{ term, filters }`), `rawColumnFilter` and `columnOperator`. `paging.filters` holds every active filter as SD `Filter` objects; the keyword becomes an `OR` group of `containFields` and `equalFields`. `SdConvertToPagingReq` builds the same paging request outside the table.

**From code.** `ref.setFilter({ search, columnFilter, columnOperator })` replaces the values and reads. `ref.clearFilter()` brings back the defaults. `reload()` applies what the user typed first.

### Actions for selected rows

```tsx
selector: {
  visible: true,
  message: (items) => `${items.length} customers selected`,
  actions: [{ title: 'Archive', click: (items) => archive(items) }],
}
```

The bar appears while something is selected. Without `actions` or `message` the table keeps its former layout. Clearing from the bar calls `onSelectAll([])`.

### Phone cards

Below 640 px, a table with `mobile.template` shows each row as a card. Filters move to the query bar and apply on commit. Sorting moves to a menu and row commands move behind one button.

```tsx
mobile: {
  rowLabel: (item) => item.name,
  template: {
    data: (item) => ({
      title: 'name',
      subtitle: { text: item.code },
      highlight: 'total',
      badge: { title: item.active ? 'Active' : 'Closed', color: item.active ? 'success' : 'secondary' },
      fields: ['city'],
    }),
  },
}
```

A slot takes a column field, rendered as in the table, or `{ text }`. Pass a function as `template` to render the card body yourself. `rowLabel` names the row for its checkbox and command menu in every layout.

### Current differences

The adapter supports synchronous text commands and explicitly fixed or hidden columns. It uses locale-aware number formatting, a loading status in place of rows, and resets to the first page on sort, filter or page-size changes. Local loaders also report read states. Numbers align to the right unless the column sets `align`. A readable title is required for commands. Raw HTML rendering is excluded. Pass a cell render function for custom content.

Not ported from Angular `085d4788d`:

- The settings modal (`modeSelectable`, choosing visible filters).
- `filter.key` and `cacheable` (filters kept between visits), and URL synchronization.
- Grouped `children` columns, export, tree, group and aggregate rows.
- The phone bottom sheet: phones use the query bar.
- `cacheValues` of `values` loaders.

The inline chip editor edits text and number fields; other types use the popover. Default icons are Lucide (`lucide-react`), where Angular defaults to Material.

See `src/table.types.spec.ts`, `src/table-data.spec.ts`, `src/filter/*.spec.ts`, `src/table.component.spec.tsx`, `src/table-query-bar.spec.tsx` and `src/table-cards.spec.tsx` for executable examples.
