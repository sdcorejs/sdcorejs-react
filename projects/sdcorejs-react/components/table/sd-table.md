# SdTable

## P06-001 contract and dependencies

Compared with `sd-table` in `versions/v19/projects/sdcorejs-angular/components/table` at `81176b46ae4ce4642163adc8b62b9a67483c4be8`. Both secondary packages resolve through `index.ts`. Status is partial. Paths in the matrix start at Angular's `src/`.

| Source | React boundary and behavior | Checks or open work |
| --- | --- | --- |
| `table.component.ts`, `models/table-option.model.ts` | Required `option: SdTableOption<T>`. Local `items()` returns rows synchronously or asynchronously. Server `items(request, pagingReq)` returns a page. `autoId` scopes the host. | Load once per source, ignore old responses, reset on replacement. |
| `models/table-column.model.ts`, `directives/sd-table-{cell,title}-def.directive.ts` | Typed nested fields. Header and cell `templateRef` become render functions. Transform is separate from raw values. | Check zero, false, missing, custom headers and cells. [Grouped columns](#grouped-columns) and [badges, copy buttons and HTML](#badges-copy-buttons-and-html) follow `085d4788d`. |
| `services/config.service.ts`, `components/config/`, `directives/sd-column-resize.directive.ts` | [Setup by users](#setup-by-users): a window for columns and filters, and widths by dragging. Stored per `key`. | Compared side by side with `085d4788d`. |
| `services/table-query-params/` | [State in the address](#state-in-the-address): `syncQueryParams` and `sdTableQueryParams`. Same format as Angular. | Compared side by side with `085d4788d`. |
| `configurations/table.configuration.ts`, `services/table-local/`, `table.component.html` | Filter first, stable sort with empty values last, slice last. Both `sort.enable` and `sortable` required. Default size 20, choices 20/50/100/200. | Verify page reset and input immutability. [Defaults for every table](#defaults-for-every-table) follow `085d4788d`. |
| `services/tree.util.ts`, `services/table-aggregate.util.ts`, `services/table-reorder/`, `pipes/sd-{group,tree,aggregate-rows}.pipe.ts` | [Tree rows](#tree-rows), [row groups](#row-groups), [totals](#totals) and [another order of rows](#another-order-of-rows). | Compared side by side with `085d4788d`. |
| `services/table-filter/`, `services/table-query-bar/`, `services/table-saved-filters/` | Server `onFilter(request, { searchValid })` prepares a request before the loader. Page numbers start at zero. SD orders use ASC/DESC. Default operators follow Angular. | [Filters](#filters) were ported again at `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`. |
| `services/table-paging/unknown-total.util.ts` | Explicit `paginate.total: 'unknown'` requires `hasMore`. Discard lookahead, stop on empty. | Check malformed results and avoid inferred totals. |
| `models/table-item.model.ts`, `services/table-selection/` | Primitive `rowKey` field or row object identity. `selector.visible` opts in. Checkbox or single radio. `onSelect(row, selected)` and `onSelectAll(selected)` are separate. | Verify disabled rows, defaults, preservation across pages and fresh objects. |
| `table.component.read-state.spec.ts`, `../../utilities/read-state/` | `onReadStateChange` reports TABLE snapshots. Only errors carry the original exception. Hide stale rows after failure. `hideReadError` suppresses the error UI. | Retry replays the failed snapshot. Verify race and unmount cleanup. |
| `services/table-export/`, `models/table-option-export.model.ts` | [Export](#export): Excel and CSV of every filtered row, or an export of the application. Numbers and dates stay numbers and dates in Excel. | Files compared side by side with `085d4788d`, cell by cell. |
| `services/table-loading/`, `models/table-option-{loading,reload,style}.model.ts` | [Loading, reload and height](#loading-reload-and-height). | Compared side by side with `085d4788d`. |
| `components/mobile-*`, `services/mobile/` | [Phone cards](#phone-cards) with sheets from the bottom. | Compared side by side with `085d4788d`. |
| `models/table-command.model.ts`, `table.component.scss` | [Commands](#commands) with icons and menus, and [details below a row](#details-below-a-row). Callbacks receive row data. Ant Table owns layout, with SD buttons, fields and pager controls. | Horizontal overflow on small screens unless [phone cards](#phone-cards) are configured. [Export](#export) follows `085d4788d`. |

The public models use React render types and `@sdcorejs/utils/models`. Private processing receives immutable inputs and creates the SD request and local page. The request hook owns loading, failure and invalidation. The adapter renders a controlled Ant Design 6 Table without a second sort or pagination pass. Applications own the loader and row persistence.

## Use

Set `aria-label` on `SdTable` when a page has more than one table or no title above it. A screen reader lists tables by that name, and on a phone it names the list of cards.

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

The `SdTableRef<Person>` exposes the page's `dataItems`, `selectedItems`, `select(items, selected)`, `readState`, `getFilterRequest()`, `clearFilter()`, `setFilter(value?)`, `reload()`, `reloadFirstPage()`, `retryRead()`, `exportExcel(columns?)`, `exportCSV(columns?)` and `exportCustom()`. `select` changes the selection without calling `onSelect` or `onSelectAll`: after an action on the selected rows, take out the ones that succeeded and leave the others for another attempt. Reload methods schedule a React update and return void. Use `onReadStateChange` for accepted results.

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
- A search bar with no row of fields always uses `'commit'`. The filter sheet of phone cards has its own Apply button.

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

**Kept between visits.** `filter.key` keeps the filter form and the shown fields the user chose. With `filter.cacheable` it also keeps the values, and the table opens with them.

### Setup by users

```tsx
const option: SdTableOption<Order> = {
  key: 'orders', // keeps the setup in this browser
  config: { visible: true, resizable: true, onResize: (field, width) => track(field, width) },
  filler: { enabled: true },
  filter: { key: 'orders', cacheable: true, search },
  columns: [
    { field: 'code', type: 'string', title: 'Code', width: '110px', minWidth: '80px', fixed: true },
    { field: 'note', type: 'string', title: 'Note', width: '200px', cell: { truncate: { enable: true } } },
    { field: 'city', type: 'string', title: 'City', invisible: true },
  ],
  …
};
```

`config.visible` adds a setup button below the table. A dot on the button says that the user changed something. The window has these parts:

- **Columns.** Show, hide and reorder columns. Give a column another title, a width, keep it in place while the table scrolls, or cut its text. Drag the handle, or focus it, press Space and use the arrow keys. Escape puts the column back.
- **Filters**, when the table has any. Pick the search bar or the query bar and the fields to show. `filter.modeSelectable: false` removes that choice.
- **Restore defaults** applies to both parts. It asks first when the page has `SdServicesProvider`.

Nothing changes until the user presses Apply. A field that the user hides loses its value, and the table reads again. A form that cannot hold a required field is not offered.

`config.resizable` lets users drag the edge of a column header, also without the window. `minWidth` and `maxWidth` in px limit both ways. Set `filler` as well: the empty column takes the space left over, so dragging one column does not change the others.

| Option | Where the choice lives |
| --- | --- |
| `key` | Columns, in this browser, for every table with that key |
| no `key` | Columns, for this table until the browser session ends |
| `filter.key` | Filter form and shown fields, in this browser |
| `filter.cacheable` | Filter values too. Needs `filter.key` |

`hidden` removes a column for good. `invisible` hides it until the user shows it. The setup keeps only what the user changed. A new title or width in the option, or another language, still reaches a column the user left alone. A column added to the option later goes last.

### Grouped columns

```tsx
{
  type: 'children',
  field: 'value', // a name for the group, not a field of the row
  title: 'Order value',
  children: [
    { field: 'quantity', type: 'number', title: 'Quantity' },
    { field: 'total', type: 'number', title: 'Total', sortable: true },
  ],
}
```

Sorting and filtering belong to the children. In the setup window the group moves, hides and gets a new title as one. `request.visibleColumns` lists the children, not the group.

### Badges, copy buttons and HTML

```tsx
{
  field: 'status', type: 'values', title: 'Status',
  option: { items: states, valueField: 'id', displayField: 'name' },
  useBadge: (value, order, items) => ({ color: items.find((state) => state.id === value)?.color as Color }),
  cell: { copiable: true },
}
```

- `useBadge` shows the text of the cell in a round badge. `title` replaces the text, `type`, `icon`, `label` and `tooltip` work as in `SdBadge`. An empty cell without `title` has no badge and shows `--`. Return `undefined` for plain text. `items` are the items of a `values` column. They are empty until a loader has answered.
- Boolean columns have a green or red badge without `useBadge`.
- `click` makes the badge a button. The `tooltip` of the column wins over the one of the badge.
- `transform` shows its text without a badge.
- `cell.copiable` offers a button that copies the value of the field, not the text of the cell: `1234.5`, not `1,234.5`.
- `htmlTemplate` of a column, or of a command in a menu, returns HTML. Scripts, event handlers, styles and unsafe addresses are removed. Prefer `cell.templateRef`.

When one of these callbacks throws, the cell shows its plain text and the console names the column once.

### Details below a row

```tsx
expand: {
  onExpand: (order) => api.lines(order.id), // optional
  templateRef: ({ item, data }) => <OrderLines order={item} lines={data as Line[]} />,
  disabled: (order) => !order.lineCount,
  multiple: true,
}
```

A row opens after the promise of `onExpand` settles, and stays closed with a message when it fails. By default opening a row closes the other one. `always` shows the details of every row without a button and does not call `onExpand`. The buttons for details and icon commands stay in view while a wide table scrolls. On a phone they scroll with the row, to leave room for the data. [Phone cards](#phone-cards) show them inside the card.

### Tree rows

```tsx
const option: SdTableOption<Item> = {
  type: 'local', rowKey: 'code', items: () => plan, columns,
  tree: { loadType: 'static', childrenKey: 'children', defaultExpanded: 1 },
};
// or read the children when their row opens
tree: { loadType: 'lazy', onExpandChildren: (item) => api.children(item.id), hasChildren: (item) => item.childCount > 0 }
```

- The button stands in the number column, or in the first column without row numbers. Numbers read `2`, `2.1`, `2.1.1`.
- Only the roots are paged and sorted. Children keep the order of the data.
- A filter on a static local tree also looks at the children. It shows the way to them, open, and brings the tree back as it was when the filter goes. A server table and a lazy tree filter the roots.
- `defaultExpanded: true` opens every row, a number the levels above it. `maxDepth` is the deepest level that shows.
- Lazy children are read once and kept until the table reads its rows again. A failed read closes the row again and goes to the console. An empty answer makes the row a leaf. The row itself is not changed.
- Each row is selected on its own. A row in a closed branch stays selected.

### Row groups

```tsx
group: { fields: ['team'], collapsible: true, selectable: (rows) => rows.length > 1 }
```

Rows of the page with the same values stand together under a heading, in the order in which each group first appears. The heading shows the values as their columns do, and the number of rows. `templateRef(context)` renders another heading, with `data`, `values`, `isExpanded`, `isSelected`, `indeterminate`, `toggleExpand` and `toggleSelect`. With a multiple selection the heading has a checkbox for its rows. `tree` and `group` do not go together: the tree wins.

### Totals

```tsx
columns: [
  { field: 'name', type: 'string', title: 'Item', aggregate: { templateRef: ({ kind }) => (kind === 'total' ? 'Total' : 'Subtotal') } },
  { field: 'cost', type: 'number', title: 'Cost', aggregate: 'SUM' },
  { field: 'due', type: 'date', title: 'Due', aggregate: (items) => earliest(items) },
],
aggregate: { scope: 'filtered', group: true, tree: { items: 'leaves', subtotal: true } },
```

A column with `aggregate` adds a total row. Number columns take `SUM`, `AVERAGE`, `COUNT`, `MIN` and `MAX`, dates `COUNT`, `MIN` and `MAX`, other columns `COUNT`. A function calculates from the raw rows. `templateRef` renders the result.

- `scope: 'page'` (default) takes the rows of this page, `'filtered'` every row that passes the filter. A server table knows only its page: an operation then shows `--` and the console says why. A function still runs, with `isComplete: false`.
- `group` adds a subtotal below each open group, `tree.subtotal` below the children of each open row.
- `tree.items` picks what counts in a tree: the `leaves` (default), the `roots`, or `all` rows. Leaves that were not read yet show `--`.
- Empty values, and text that is not a number, are left out. An average of nothing shows `--`.
- On a phone each total has the title of its column.

`footer({ items, column })` of a column draws a cell below the totals, with the rows of the page.

### Export

```tsx
const option: SdTableOption<Order> = {
  type: 'server', rowKey: 'id', items: (request) => api.orders(request), columns,
  export: {
    visible: 'ALL', // or 'EXCEL', 'CSV'
    fileName: 'Orders',
    max: 50_000,
    maxItemsPerRequest: 1000,
    batch: 2, // requests at the same time
    mapping: (orders) => api.addNames(orders), // optional, for each batch
    columns: [{ field: 'phone', title: 'Phone' }], // only in the file
  },
};
```

- The file has every row that passes the filter, not only the page. A server table reads them page by page with the same `items`, or with `export.items`. Such a request has `isExported: true`. Without a total it reads until the source ends.
- The columns are the ones on screen, in the order and with the titles of the user. `export: { disabled: true }` keeps a column out, and `export.description` adds a line below its title in Excel.
- `transform(value, row, { isExport: true })` can give the file another value. Values without it stay numbers and dates in Excel. CSV writes dates as `yyyy/MM/dd`.
- More rows than `max` write no file and tell the user. Messages need `SdServicesProvider`.
- `sheets` adds sheets to the Excel file.
- `export: { type: 'custom', onExport: (request) => … }` hands the filter to the application.
- `ref.exportExcel(columns?)`, `ref.exportCSV(columns?)` and `ref.exportCustom()` start an export without the button. They reject when it fails. A second export waits for nothing: it is ignored while one runs.

Excel files need the optional package `exceljs`. It loads with the first export.

### Loading, reload and height

```tsx
loading: { skeleton: true, skeletonRows: 5, showDelay: 300, minDuration: 400, dim: true },
reload: { visible: true, onReload: (items, { fromSource }) => track(fromSource) },
style: {
  maxHeight: '60vh',
  rowCss: (order, index, { level }) => (order.late ? { background: 'var(--sd-warning-light)' } : undefined),
},
```

- Before the first rows, grey shapes stand in their place. After that the last rows stay until the next ones are here. A bar shows when that takes longer than `showDelay` ms, and then for at least `minDuration` ms. `dim` makes the old rows paler.
- An error or an empty answer takes the old rows away.
- `reload.visible` adds a button below the table. It applies what the user typed, then reads. On a phone the user pulls the cards down. `onReload` runs after each read, with `RELOAD`, or `PAGING` for another page, sort or filter.
- With `maxHeight` the rows scroll between the header and the totals. `minHeight` keeps room for few rows.
- In [SdPageList](../../modules/layout/sd-page-list.md) the main table takes the height that is left, without `maxHeight`. A frame of your own does the same with the context `SD_TABLE_LAYOUT`: `fillTarget` is the element that takes the height, the table or a wrapper around it, and has to be in a flex column.
- `rowCss` returns the style of a row or card. Use a solid background: pinned cells take it too.

### Another order of rows

```tsx
rowReorder: { enabled: true, onChange: (rows, moved, from, to) => api.saveOrder(rows.map((row) => row.id)) }
```

Each row gets a handle. Drag it, or focus it, press Space, use the arrow keys and press Space again. Escape puts the row back. `onChange` runs once when the row is put down in another place. The new order wins over the sort until the next sort, filter or read. A row stays in its group, and a tree row moves with everything below it. Only roots have a handle. `disabled` gives a row a handle that cannot be used. The table keeps the order while it is open. Save it in `onChange`.

### Your own content

```tsx
<SdTable
  option={{ ...option, command: { commands, header: () => <SdButton title="Add" onClick={add} /> } }}
  searchRight={<SdCheckbox label="Only mine" model={mine} onSdChange={setMine} />}
  renderState={({ state, retry, action }) =>
    state === 'error' ? <Failed onRetry={retry} /> : <NoOrders onCreate={action} />
  }
  onDataStateAction={create}
/>
```

- `searchRight` stands at the end of the search bar or the query bar, and only together with that bar.
- `command.header` stands above the commands of the rows.
- `renderState` takes the place of the rows after a failed read, or when there are none. The hint for a required filter stays, and `hideReadError` also hides an error drawn by you.
- Content above the table is content before `<SdTable>`. Angular has the slot `sdTableTop` for it.

### Row numbers

`index: { enabled: true }` adds a column that counts over all pages. `title` defaults to `#` and `width` to 50px.

### Defaults for every table

```tsx
import { SD_TABLE_CONFIGURATION } from '@sdcorejs/react/components/table';

<SD_TABLE_CONFIGURATION.Provider
  value={[
    {
      paginate: { pageSize: 50, pages: [50, 100] },
      filter: { mode: 'query-bar', operator: { list: { string: ['CONTAIN', 'EQUAL'] } } },
      images: { dataEmpty: '/empty.svg' },
      loading: { showDelay: 500 },
      mobile: { autoTemplate: true }, // cards on phones for every table
    },
    { key: 'legacy', filter: { operator: { list: { string: ['EQUAL'] } } } },
  ]}
>
  <App />
</SD_TABLE_CONFIGURATION.Provider>
```

What a table sets itself wins, field by field. Lists are replaced as a whole. `option.configurationKey: 'legacy'` puts the entry with that `key` over the one without a key. An unknown key uses the one without a key, and two entries with the same key are an error. `filter.operator` is for columns with `filter.operator.enable`: an empty list takes the choice away from that type. `images` stand above the message of a table without rows. An inline `value` is fine: the table reads again only when its content changes.

### Commands

```tsx
commands: [
  { title: 'Edit', icon: 'edit', click: edit },
  {
    title: 'More', // three dots without an icon
    children: [
      { title: 'Print', icon: 'print', click: print },
      { title: 'Cancel', color: 'error', disabled: (order) => order.sent, hidden: (order) => api.isLocked(order.id), click: cancel },
    ],
  },
]
```

A command with an icon is an icon button with its title as tooltip and accessible name. Without an icon it is a text link. `title`, `icon`, `disabled` and `hidden` can be functions of the row. A promise from `hidden` keeps the command out until it settles, and is asked once for each row that is read. A menu disappears when all its commands are hidden. `command: { align: 'left', commands }` moves the column to the start.

### State in the address

```tsx
<SdTable option={option} autoId="orders" syncQueryParams />
```

The keyword, filters, sorting, page and page size are written to `table-<autoId>` in the address, as JSON with only what differs from the defaults. Opening or reloading the link shows the same view. The current history entry is replaced, so Back still leaves the page. The table ignores unknown fields, sizes that are not in `paginate.pages`, and text it cannot read. A link wins over kept filter values.

Build a link to a table on another page:

```tsx
const query = new URLSearchParams(
  sdTableQueryParams('orders', { columnFilter: { status: ['new'] }, sort: { field: 'total', direction: 'desc' } }),
);
<a href={'/orders?' + query}>New orders</a>
```

An address is not private. Do not turn this on for a table whose filters hold personal data.

Without further setup the table uses the browser history and follows Back and Forward. To let a router own the address, put `SdNavigationProvider` around the application. `SdTabGroup`, `SdAnchor` and links use it too. See [navigation](../../core/README.md#navigation).

```tsx
// React Router
function Navigation({ children }: { children: ReactNode }) {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  return (
    <SdNavigationProvider url={pathname + search + hash} onNavigate={navigate}>
      {children}
    </SdNavigationProvider>
  );
}
```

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

Below 640 px, a table with `mobile.template` shows each row as a card.

```tsx
mobile: {
  rowLabel: (item) => item.name,
  template: {
    data: (item) => ({
      title: 'name',
      subtitle: { text: item.code },
      badge: { title: item.active ? 'Active' : 'Closed', color: item.active ? 'success' : 'secondary' },
      highlight: 'total', // the first field, in bold
      fields: ['city', 'due'],
      maxFields: 4, // the others open with a button
    }),
  },
}
```

- A slot takes a column field, drawn as in the table, or `{ text }`. Hidden columns work too. A field without a column loses its place, and the console says so once.
- Pass a function as `template` to render the card body yourself.
- `mobile.autoTemplate` of `SD_TABLE_CONFIGURATION` makes cards from the columns on screen for tables without a template: the `rowKey` as title, a badge, a text, then the rest. `template: false` keeps the table.
- `rowLabel` names the row for its checkbox and commands in every layout.

Filters, sorting, tools and row commands open as sheets from the bottom. Back closes a sheet, also one step inside the filters. A table inside a dialog leaves the browser history alone.

- **Filters.** A row of chips shows what filters. The first chip opens all fields, another one its own field. Nothing applies before the user presses Apply. That button is in every step, with Back beside it, so a user can apply from inside one field. Clear shows only when there is something to clear. A field with several operators shows them as [chips](../operator/sd-operator.md#sdoperatorgroup) under "Điều kiện". `filter.queryBar` does not matter here. Required choices stand above the chips.
- **Another page** starts at the top of the table, also when the user pressed the button below the last card.
- **Selection.** After the first checkbox, a tap on a card selects it. The bar with the actions stays at the bottom of the screen. Without a selection, a tap opens the commands of the row.
- **Tools.** Files and the setup window, without its filter part.
- Details open inside the card, with the button "Details".

### Current differences

Numbers follow `format.number` of the [configuration](../../core/README.md), as in SdInputNumber: `1,234,567.89`, or `1.234.567,89` when you set it. The language does not change them. Only the line under the table and the page numbers use the format of the language: `1.001–1.025 / 12.345` in Vietnamese. The line under the table says which rows are on screen, also when they are all there. The page size stays on offer as long as there are more rows than its smallest choice. The bar for selected rows stands under the rows, so the first tick does not move them. Another page, sort or filter starts at the first row, while a reload keeps the place.

The table shows a loading status in place of rows, and resets to the first page on sort, filter or page-size changes. Local loaders also report read states. Numbers align to the right unless the column sets `align`. A readable title is required for commands. Pass a cell render function for custom content.

Where React differs from Angular `085d4788d` on purpose:

- Commands stand at the end of the row by default. Angular puts them at the start.
- The filler column stands before the detail and command columns.
- Filters of grouped columns stand under the titles of the children.
- Users can also resize the columns of a group, and the widths are kept.
- A stored setup survives a change of the option. Angular drops it when a column of the option changes, even its title.
- A new title or another order of columns does not read again. Angular reads once.
- A row that cannot be opened has a disabled button. In Angular the button does nothing.
- A dragged row moves inside its group. Angular counts the headings as rows, so there another row moves, or none.
- A width in the setup window takes px or another CSS unit. Other text clears it.
- A query bar kept from an earlier visit gives way to the search bar when a required field cannot be shown in it.
- Row numbers of a tree count on over the pages, and closing a group does not change them.
- A lazy tree keeps its children in the table. Angular writes them into `children` of the row.
- A row that hangs in two places of a tree shows once, also in a circle.
- A row at `maxDepth` has no button.
- The heading of a group shows its values as the columns do. Angular shows them as JSON. `group.selectable` works; Angular never reads it. The context has `data`, without `items`.
- Callbacks of the selection also get selected rows in closed branches.
- Rows can be moved with the keyboard, and `onChange` counts positions over open and closed groups alike.
- Totals follow the language of the interface, with at most two decimals. `$implicit` of the aggregate context is not there: use `value`.
- Export writes `transform` of `export.columns` always. Angular needs `type: 'default'` for it. A custom export may return nothing; Angular needs a promise.
- `exportExcel()` and `exportCSV()` reject when they fail. Angular shows a message and resolves.
- `rowCss` gets the index of the row. Angular leaves it out.
- `onReload` always tells its source, and the table does not wait for its promise.
- A command of a card closes its sheet first and runs then, so a dialog it opens gets the focus. Angular keeps the sheet until the promise of the command settles.
- A card has no tab stop of its own. Its checkbox and the command button do the same.
- On a phone a screen reader does not reach the page behind an open sheet.
- The copy button also offers zero and nested fields, and stands on the left in a column aligned to the right.

Not ported from Angular `085d4788d`:

- `style.shadow`, `export.key`, `export.enableUpload` and `SdPopupExport`: Angular declares them and never reads them.
- Reading a setup that the Angular table stored before version 3.14.

The inline chip editor edits text and number fields; other types use the popover. Default icons are Lucide (`lucide-react`), where Angular defaults to Material.

See `src/table.types.spec.ts`, `src/table-data.spec.ts`, `src/table-layout.spec.ts`, `src/table-setup.spec.tsx`, `src/table-columns.spec.tsx`, `src/table-sync.spec.tsx`, `src/table-url.spec.ts`, `src/filter/*.spec.ts`, `src/table.component.spec.tsx`, `src/table-query-bar.spec.tsx`, `src/table-tree.spec.tsx`, `src/table-groups.spec.tsx`, `src/table-row-order.spec.tsx`, `src/table-content.spec.tsx`, `src/table-export.spec.ts`, `src/table-files.spec.tsx`, `src/table-loading.spec.tsx`, `src/table.configuration.spec.tsx` and `src/table-cards.spec.tsx` for executable examples.
