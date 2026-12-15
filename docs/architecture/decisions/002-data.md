# 002 · Typed data controls

## Contract matrix

| Angular reference under components | React owner | Verification |
| --- | --- | --- |
| table/src/models/table-option.model.ts | SdTableOption<T> retains the local/server discriminant. Local items() is sync or async. A server read returns items with total or hasMore. | Nonmutating sort, stable identities, page reset, stale reads, rejected reads and retry |
| table/src/models/table-column.model.ts | Columns retain fields and explicit names. Keep value transforms separate from rendering. | Zero, false, missing and custom cell output |
| table/src/models/table-option-selector.model.ts | Selection belongs to row keys. Selector callback names remain unchanged in the option. | Single and multi, disabled items, changing pages |
| tree/src/tree.model.ts | Static nodes have children. Lazy nodes have hasChildren and an expansion loader. Item identity is id. | Expansion, checked state, duplicate reads and late responses |
| table/src/table.component.ts, tree/src/tree.component.ts | Adapters own Ant Design mappings, keyboard interaction, refs, labels and event delivery. | Browser fixtures and typed examples use public exports |

## Dependency order

1. Define table and tree models independently of the renderer. Share only framework-independent @sdcorejs/utils types.
2. Derive local views from immutable input, explicit sort, filter, pagination and expansion. Use stable IDs to keep user intent across rerenders.
3. Keep request state outside view mapping. Only the current request can publish data or failure. Never invent remote totals. A caller supplies the loader so the service and controls can evolve independently.
4. Bind narrow typed props to Ant Design. Expose supported operations only. Test each layer before integrating local and server fixtures.
5. Preserve the remaining tasks in P06 for persisted settings, grouped and edited rows, mobile layouts, export and query workflows. Assess large-list performance before accepting these paths.
