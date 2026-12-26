---
artifact_id: execution-p06-table-files-phone
artifact_kind: execution-doc
change_ref: react-remaining-port
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-22-remaining-port.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P06-TABLE-FILES-PHONE

| Field | Value |
| --- | --- |
| Phase | P06 |
| Milestone | P06-TABLE-FILES-PHONE, batch 1C of the remaining port |
| Tasks | P06-017 |
| Date | 2026-12-23 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 45b9777 (`main`, merge of pull request 9) |
| Angular commit ported | 085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144 |
| Angular inventory | 085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144 (unchanged) |

## Completed work

Under `projects/sdcorejs-react/components/table/src`:

- `table-export.ts`, `table-export.types.ts` and `use-table-export.tsx`: reads every filtered row in batches and gives them to `SdExcelService`. `exceljs` stays an optional package that loads with the first export.
- `table-sheet.tsx`: the sheet from the bottom, with an entry in the browser history so that Back closes it. Inside a dialog it leaves the history alone.
- `filter/mobile-filter.ts` and `table-mobile-filter.tsx`: the chips and the filter sheet with its second step for one field.
- `table-mobile-tools.tsx`, `table-pull-refresh.tsx`, `mobile-card.ts` and `table-cards.tsx`: tools, pull to refresh, automatic cards, details and commands of a card.
- `table-loading.tsx`: when the shapes and the bar show, and for how long.
- `use-table-data.ts`: the last rows stay while the next ones load.
- Slots: `footer` of a column, `command.header`, `searchRight`, `renderState` and `onDataStateAction`.

The showcase has a new table of deliveries with export, phone cards, a slow server, a fixed height and automatic cards.

## Compared with Angular

`scripts/parity/side-by-side/scenarios/table.mjs` has four new scenarios: `files`, `reading`, `phone` and `slots`. The Excel and CSV files of both libraries are read back and compared cell by cell for a local table, a tree and a server table.

Results of the side by side runs on Windows, Chromium:

| File | Equal | Accepted differences | Not accepted |
| --- | --- | --- | --- |
| table, 19 scenarios | 178 | 16 | 0 |
| tree | 93 | 5 | 0 |
| components | 284 | 109 | 0 |

The first run of `components` had one difference in `href`. It came from the scenario: on a busy computer the new tab opened after the wait of 1.5 seconds and counted for the next address. The scenario now waits up to 20 seconds for the address that opens a tab. It then gave the same result 21 times under load, and the table above has the count after that change.

New differences on purpose. The scenario file and [sd-table.md](../../../projects/sdcorejs-react/components/table/sd-table.md#current-differences) give the reasons:

- `onReload` always tells its source, and `rowCss` gets the index of the row. Angular leaves both out.
- The request for the rows of a file also carries the shown columns.
- A command of a card closes its sheet first and runs then, so that a dialog it opens gets the focus.
- `transform` of `export.columns` works without `type: 'default'`.

`style.shadow`, `export.key`, `export.enableUpload` and `SdPopupExport` are not ported: Angular declares them and never reads them.

## Found while testing

- Pinned cells covered the header and the totals of a table with a fixed height.
- The total of a page showed 0 before the first rows were there.
- The setup window waited for the end of an animation that never came with reduced motion. It opens after half a second at the latest now.
- The totals of phone cards were landmarks with the same name on a page with two tables. They are plain groups now.
- The name of the filter chip did not contain its visible count.

## Verification

| Check | Result |
| --- | --- |
| Unit tests | 1,289 tests in 133 files. The full run had one failure, a test that pressed the same button twice within 300 ms. That test was repaired and passed four times. The files touched afterwards were run again, not the whole suite |
| Browser tests, desktop and mobile | Full run: 244 passed, 5 skipped, 5 failed. The five looked for the desktop filter on a phone. They were adapted to the phone filter and pass |
| Lint, format, types, build | pass |
| Packed consumer | 83 entries, types and server rendering pass |
| Parity, offline and against Angular `085d4788d` | no changes, no errors |
| Screenshots | table of deliveries and the content slots, desktop and phone, light and dark |

The browser run also found that the clear button of `SdSearchField` lost the focus together with the button. The focus now returns to the input.

Not tested: screen readers, Safari, Firefox and touch on a real phone. Pull to refresh ran with touch events in Chromium.

CI on the pull request runs the whole verification again.

## Recovery

Start from `main` after the merge. To port later Angular changes, diff `085d4788d..HEAD` in the Angular repository. Batch 2 of the plan is next.
