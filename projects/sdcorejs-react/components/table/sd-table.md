# SdTable

## P06-001 contract and dependencies

Compared with `sd-table` in `versions/v19/projects/sdcorejs-angular/components/table` at `81176b46ae4ce4642163adc8b62b9a67483c4be8`. Both secondary packages resolve through `index.ts`. Status is partial. Paths in the matrix start at Angular's `src/`.

| Source | React boundary and behavior | Checks or open work |
| --- | --- | --- |
| `table.component.ts`, `models/table-option.model.ts` | Required `option: SdTableOption<T>`. Local `items()` returns rows synchronously or asynchronously. Server `items(request, pagingReq)` returns a page. `autoId` scopes the host. | Load once per source, ignore old responses, reset on replacement. |
| `models/table-column.model.ts`, `directives/sd-table-{cell,title}-def.directive.ts` | Typed nested fields. Header and cell `templateRef` become render functions. Transform is separate from raw values. | Check zero, false, missing, custom headers and cells. Lookup, badges and grouped headers remain open. |
| `configurations/table.configuration.ts`, `services/table-local/`, `table.component.html` | Filter first, stable sort with empty values last, slice last. Both `sort.enable` and `sortable` required. Default size 20, choices 20/50/100/200. | Verify page reset and input immutability. |
| `services/table-filter/table-filter.model.ts` | Server `onFilter` prepares a request before the loader. Page numbers start at zero. SD orders use ASC/DESC. String, number and boolean use CONTAIN, EQUAL and EQUAL by default. | Manual/external, quick search, full operator UI and query bar are deferred. |
| `services/table-paging/unknown-total.util.ts` | Explicit `paginate.total: 'unknown'` requires `hasMore`. Discard lookahead, stop on empty. | Check malformed results and avoid inferred totals. |
| `models/table-item.model.ts`, `services/table-selection/` | Primitive `rowKey` field or row object identity. `selector.visible` opts in. Checkbox or single radio. `onSelect(row, selected)` and `onSelectAll(selected)` are separate. | Verify disabled rows, defaults, preservation across pages and fresh objects. |
| `table.component.read-state.spec.ts`, `../../utilities/read-state/` | `onSdReadStateChange` reports TABLE snapshots. Only errors carry the original exception. Hide stale rows after failure. `hideReadError` suppresses the error UI. | Retry replays the failed snapshot. Verify race and unmount cleanup. |
| `models/table-command.model.ts`, `table.component.scss` | Command callbacks receive row data. Ant Table owns layout, with SD buttons, fields and pager controls. | Horizontal overflow on small screens. Mobile cards, resizing, persisted settings, grouping, editing, exporting and tree rows remain open. |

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

The `SdTableRef<Person>` exposes the page's `dataItems`, `selectedItems`, `readState`, `getFilterRequest()`, `clearFilter()`, `reload()`, `reloadFirstPage()` and `retryRead()`. Reload methods schedule a React update and return void. Use `onSdReadStateChange` for accepted results.

### Current differences

The adapter supports string, number and boolean fields, synchronous text commands, inline filters and explicitly fixed or hidden columns. It uses locale-aware number formatting, immediate reads, a loading status in place of rows, and resets to the first page on sort, filter or page-size changes. Local loaders also report read states. CSV, date/time conversion, dynamic filter configuration, persisted settings, URL synchronization, Angular loading timing, mobile card layouts and the remaining public methods are open. A readable title is required for commands. Raw HTML rendering is excluded. Pass a cell render function for custom content.

See `src/table.types.spec.ts`, `src/table-data.spec.ts` and `src/table.component.spec.tsx` for executable examples.
