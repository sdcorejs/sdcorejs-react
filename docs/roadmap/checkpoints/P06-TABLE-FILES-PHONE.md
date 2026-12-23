# Development checkpoint · P06-TABLE-FILES-PHONE

[Execution, evidence and recovery](../../../.sdcorejs/docs/react/2026-12-23-p06-table-files-phone.md)

**Angular commit ported: `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`.** Each ported file says so in its header. To port later Angular changes, diff `085d4788d..HEAD` in the Angular repository over `components/table`.

This is batch 1C of the [plan for the remaining port](../../../.sdcorejs/plans/react/2026-12-22-remaining-port.md). With it `SdTable` has everything of the Angular table except `SD_TABLE_LAYOUT`, which comes with the layout module.

What is new, described in [sd-table.md](../../../projects/sdcorejs-react/components/table/sd-table.md#export):

- Export of every filtered row to Excel or CSV, or through the application.
- Phone cards with sheets for filters, sorting, tools and row commands, details, selection by tap, pull to refresh, and cards made from the columns.
- Grey shapes before the first rows, the last rows while the next ones load, a reload button.
- A height with a header and totals that stay in view, and styles per row.
- Content slots: column footers, the header of the commands, the end of the search bar, and the place of the rows after a failed or empty read.

The batch belongs to 1.0.0, which the owner releases after the whole roadmap is done.

Next action — The owner reviews and merges. Batch 2 (files) goes on.
