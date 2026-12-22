---
artifact_id: execution-p06-table-setup
artifact_kind: execution-doc
change_ref: react-remaining-port
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-22-remaining-port.md
commit_policy: with-change
owner: sdcorejs-execute-plan
---
# Development checkpoint · P06-TABLE-SETUP

| Field | Value |
| --- | --- |
| Phase | P06 |
| Milestone | P06-TABLE-SETUP, batch 1A of the remaining port |
| Tasks | P06-017 |
| Date | 2026-12-22 UTC |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 0fb604d (`main`, merge of pull request 7) |
| Angular commit ported | 085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144 |
| Angular inventory | 085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144 (unchanged) |

## Completed work

Under `projects/sdcorejs-react/components/table/src`:

- `table-layout.ts`: the pure model. It merges a stored setup with the option, orders columns, flattens groups and reads widths.
- `table-setup.tsx` and `use-reorder.ts`: the setup window, and moving a column with the mouse or the keyboard.
- `table-heading.tsx`: titles, and the handle that changes a width. Widths are CSS variables, so dragging does not render the rows again.
- `table-cell.tsx`, `table-commands.tsx`, `use-table-expand.tsx`: cut text, commands and menus, details below a row.
- `use-table-store.ts`: the setup, the filter form and the filter values in browser storage. Damaged entries are ignored.
- `table-url.ts`: the parameter `table-<autoId>`, in the format of Angular. A link is untrusted input: unknown fields, operators and sizes are dropped.
- `table.component.tsx`, `table-adapter.tsx` and `filter/`: the parts above connected to the read, the filters and Ant Table.

Under `projects/sdcorejs-react/core`:

- `navigation.tsx`: `SdNavigationProvider`. Several components can write before the router renders, and the second one starts from the first change.
- `query-param.ts`: a value from the address is applied first and then written once. Before this, a table removed its parameter on open and wrote it again.

The IDs for tests of column filters changed to those of Angular: `-inline-<field>` and `-filter-trigger-<field>`.

## Compared with Angular

`scripts/parity/side-by-side/scenarios/table.mjs` has ten scenarios for one table on both pages: links, writing the address, the setup window, moving columns with the keyboard, the filter part of the window, stored choices, grouped columns, resizing, commands and details. 96 steps are equal. Eight differ on purpose, and the file gives the reasons:

- React clears a width that is not a positive number. Angular ignores it and leaves the text.
- Users can resize the columns of a group in React.
- A stored setup survives a change of the option. Angular drops it, even when only a title changes.
- Both stretch the columns of a wide table. The widths differ by a few pixels.

The comparison compares behavior, not pixels.

## Found by looking at the screens

- On a phone the columns fixed at both ends covered the whole width, so no other column could be seen. The buttons for details and commands now scroll with the row there.
- Columns without room shrank to one letter per line. Widths are now exact, and a crowded table scrolls sideways.
- The buttons of the setup window broke over lines on a phone.

## Found by the browser checks and by reading the code again

- Columns without a title had an empty header cell. A screen reader now finds a plain cell there.
- The table page of the showcase had two regions with the same name.
- Details that arrived after the user had turned the page closed the rows opened on the new page.

## Decisions after the pull request was opened

- `forms/scan-input` is removed from React on the owner's decision: the component, its entry point, texts, showcase page, tests and comparison script. Its 19 rows in the parity manifest are Angular-only. The check of an icon button under the mouse now uses the command menu of the table.
- Version 1.0.0 is released after the whole roadmap is done. The "Unreleased" part of the changelog moved into its section.

Checked again after the removal: typecheck, lint, format, build, offline and live parity and the packed package pass. All 1,204 Vitest tests in 123 files pass. In the browser 234 checks pass and 2 are skipped.

## Not in this batch

Tree, group and aggregate rows and reordering of rows are batch 1B. Export and the phone sheet are batch 1C. `useBadge`, `copiable`, `htmlTemplate` of commands and `SD_TABLE_CONFIGURATION` stay open.

## Verification

- Typecheck, lint, format check, build and the offline parity check pass. The live parity check against a clean clone of Angular `085d4788d` passes too.
- All 1,226 Vitest tests in 125 files pass.
- Browser checks on desktop and phone: 240 pass and 2 are skipped. An older check of the table page first failed in both sizes, because the page now has two tables. It was corrected and run again on its own.
- The packed package installs, builds and renders on the server. `syncQueryParams` with a real router was not run; the tests of `SdNavigationProvider` use a small stand-in.
- Side by side with Angular: the table scenarios above, and the components again without a new difference.
- Screenshots of the table, the setup window and its filter part on desktop and phone, light and dark.

CI on the pull request runs the whole verification again.

## Recovery

Start from `main` after the merge. To port later Angular changes, diff `085d4788d..HEAD` in the Angular repository. Batch 1B of the plan is next.
