# Development checkpoint · P06-TABLE-SETUP

[Execution, evidence and recovery](../../../.sdcorejs/docs/react/2026-12-22-p06-table-setup.md)

**Angular commit ported: `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`.** Each ported file says so in its header. To port later Angular changes, diff `085d4788d..HEAD` in the Angular repository over `components/table`.

This is batch 1A of the [plan for the remaining port](../../../.sdcorejs/plans/react/2026-12-22-remaining-port.md).

What is now in `SdTable`, described in [sd-table.md](../../../projects/sdcorejs-react/components/table/sd-table.md#setup-by-users):

- The setup window for columns and filters, with choices kept per `key`.
- Resizing by dragging, limits of the width, and a filler column.
- Columns under one shared header, details below a row, row numbers and cut text.
- Commands with icons, menus and functions of the row.
- Filters, sorting and the page in the address, and `sdTableQueryParams` for links.
- Filters kept between visits.
- `SdNavigationProvider` in `core`, which lets the router of the application own the address. Tabs and anchors use it too.

Not in this batch: tree, group and aggregate rows and reordering of rows (1B), export and the phone sheet (1C). `useBadge`, `copiable`, `htmlTemplate` of commands and `SD_TABLE_CONFIGURATION` are not in the plan by name. The owner can add them to 1B or 1C.

The batch belongs to 1.0.0, which the owner releases after the whole roadmap is done (decision of 2026-12-22).

Next action — The owner reviews and merges. Then batch 1B.
