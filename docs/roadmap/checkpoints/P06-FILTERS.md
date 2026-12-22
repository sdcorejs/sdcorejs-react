# Development checkpoint · P06-FILTERS

[Execution, evidence and recovery](../../../.sdcorejs/docs/react/2026-12-21-p06-filters.md)

**Angular commit ported: `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`.** Each ported file says so in its header ("Adapted from SDCoreJS Angular v19 at 085d4788d"). To port later Angular changes, diff `085d4788d..HEAD` in the Angular repository over `components/table`, `components/query-bar` and `components/query-builder`.

On 2026-12-21 the owner asked to port the new filters of the Angular table, query bar and query builder to React before release 1.0.0. They also chose Lucide as the default icon set and event names without the `Sd` prefix.

What is now in React:

- `SdTable` filters: a search bar with typed fields, a query bar mode, `applyOn`, required fields, saved filters, column filters for the new types and `ref.setFilter()`. See [sd-table.md](../../../projects/sdcorejs-react/components/table/sd-table.md#filters).
- `SdQueryBar`, standalone. See [sd-query-bar.md](../../../projects/sdcorejs-react/components/query-bar/sd-query-bar.md).
- `SdQueryBuilder`, with its model and serializer. See [sd-query-builder.md](../../../projects/sdcorejs-react/components/query-builder/sd-query-builder.md).
- Lucide icons through `lucide-react`, and the event rename. The parity checker now maps `sdX` events to `onX`.

Not ported: the table settings modal and mode switch, `filter.key` and `cacheable` persistence, URL sync, export, tree rows, grouping, aggregates and grouped `children` columns.

Next action — The parity snapshot moved to `085d4788d` in [P08-ANGULAR-085D478](P08-ANGULAR-085D478.md). P06-015, P06-016 and P06-017 stay partial until the open table features are ported.
