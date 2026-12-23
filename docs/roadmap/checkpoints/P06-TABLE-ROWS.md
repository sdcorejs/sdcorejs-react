# Development checkpoint · P06-TABLE-ROWS

[Execution, evidence and recovery](../../../.sdcorejs/docs/react/2026-12-23-p06-table-rows.md)

**Angular commit ported: `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`.** Each ported file says so in its header. To port later Angular changes, diff `085d4788d..HEAD` in the Angular repository over `components/table` and `components/tree`.

This is batch 1B of the [plan for the remaining port](../../../.sdcorejs/plans/react/2026-12-22-remaining-port.md).

What is now in `SdTable`, described in [sd-table.md](../../../projects/sdcorejs-react/components/table/sd-table.md#tree-rows):

- Rows below rows, read at once or when a row opens.
- Groups of rows, with a heading that closes and selects them.
- Totals of the page or of every filtered row, and subtotals of groups and branches.
- Another order of rows, with the mouse or the keyboard.
- Badges, copy buttons and HTML in cells, and one place for the defaults of every table (`SD_TABLE_CONFIGURATION`).

What is now in `SdTree`, described in [sd-tree.md](../../../projects/sdcorejs-react/components/tree/sd-tree.md#navigation):

- Opening items (`navigation`, `activeId`), keys, a menu per row and actions for selected items.
- Search in the loaded items or on the server, and finding an item that is not loaded yet.

Dragging uses the code of the setup window. `@dnd-kit` was tried and left out.

Not in this batch, for 1C: export, the phone sheet, `option.loading`, `option.reload`, `option.style`, footer templates and `mobile.autoTemplate`.

The batch belongs to 1.0.0, which the owner releases after the whole roadmap is done.

Next action — The owner reviews and merges. Then batch 1C.
