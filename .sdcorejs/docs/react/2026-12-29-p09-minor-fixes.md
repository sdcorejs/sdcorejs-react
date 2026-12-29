---
artifact_id: execution-p09-minor-fixes
artifact_kind: execution-doc
change_ref: react-release-1-0-0
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-22-remaining-port.md
commit_policy: with-change
owner: sdcorejs-repair-loop
---
# Development checkpoint · P09-MINOR-FIXES

| Field | Value |
| --- | --- |
| Phase | P09 |
| Milestone | Repairs of the medium and small faults of the last review before 1.0.0 |
| Date | 2026-12-29 |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | c49c6f9 |
| Angular commit compared | 085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144 (unchanged) |

The review of `62ab13c` had eight reports. The serious faults are repaired in [P09-REVIEW-FIXES](2026-12-28-p09-review-fixes.md) and [P09-DOCS-FIXES](2026-12-28-p09-docs-fixes.md). The owner then asked for the medium and small ones. Each was looked up in the present code first. Changes of names, types and defaults that an application would notice are not part of this work.

## Repairs

| Area | Repair | Tests |
| --- | --- | --- |
| Table and tree | The last page after a delete, titles and filters in line on a touch screen, whole pixels for rows, the title of a number column over its numbers, names for screen readers | `table.component.spec.tsx`, `tree.component.spec.tsx`, `release-review.spec.ts` |
| Date fields | Pasted dates, separators while typing, Enter submits, the message of a range in the wrong order, one focus outline, the arrow in the middle | `date*.spec.tsx`, `date-input.util.spec.ts`, `release-review.spec.ts` |
| Other fields | Icons at one distance, the counter in the free line under the field, one disabled look, the sizes `sm` and `lg`, chips on a touch screen, an inline `validator` that does not blink, "no match" in lists, high contrast mode | `form-control.spec.tsx`, `release-review.spec.ts` |
| Navigation | Breadcrumb on a phone and its "…" button, tabs that scroll with the wheel, the line of the stepper, the anchor without `scrollend` | `breadcrumb`, `inline-scroll`, `stepper` and `anchor` specs, `release-review.spec.ts` |
| Messages and dialogs | Many messages scroll, larger targets on touch, a dialog without a title | `release-review.spec.ts` |
| Files and planning | The bar of the file explorer under the files, flat rows between 720 and 800 pixels, an empty video, icons of the picture viewer, colors and edges of the map and the dispatch board, the whole width for the text of a kanban card | `file-explorer.component.spec.tsx`, `docs.spec.ts`, `release-review.spec.ts` |
| Sample screens | Focus after a move by keyboard, a way back from a record that is not there, the drawer of an order, cards for the preview of an import on a phone, and the permission of a route in the guide | `pattern.spec.ts`, `release-review.spec.ts` |
| Package | `'use client'` on the files of components, no types of `pdfjs-dist` at the root, the `default` condition, `./package.json`, the lowest versions of `@sdcorejs/utils` and `lucide-react`, CSS without a byte order mark | `scripts/consumer.mjs` checks the packed files |
| Guide site | A start page, a page for unknown addresses, search without accents and with other names, a guide for forms, required fields and descriptions in the tables, an import in every sample, contents of a page, Back to the same place, the theme of the system | `docs.spec.ts`, `search.spec.ts`, `imports.spec.ts` |

## How it works

- `core/inline-scroll.ts` gives a row of tabs its wheel and says on which side more tabs are. `SdTabGroup` and `SdTabRouterOutlet` share it.
- The build adds `'use client'` to the modules that use React state or context. `consumer.mjs` checks one that has it and one that has not.
- `showcase/src/search.ts` has the other names of components, such as "dialog" for `SdModal`. `showcase/src/imports.ts` finds the exports that a sample uses and writes their import.
- The descriptions in the tables of the site come from the comments of the types, so an editor shows the same text.

## Not repaired

| Finding | Reason |
| --- | --- |
| The edge of controls has less than 3:1 on a tinted surface | The owner chose this edge. On white it has 3:1 or more |
| The header of `SdPage` has another inset than its content, and a message covers the actions of a header | The same in Angular |
| The texts of all five languages are in the package root | A known price of switching without loading |
| `onDownload` has `filename` and `fileName`, five refs are called `…Handle`, `onForbiden`, `visibledColumns`, `unknown` in `onModelChange` of the checkbox, switch, radio and code editor, `headerPosition` and the value of `SdMiniEditor`, the defaults of `disableBackdropClose`, deprecated items, about 80 exports without `Sd` | Public names, types and defaults. The owner decides |
| Six later commits of Angular | The port stays at `085d4788d` until the owner moves it |

## Verification

On Windows with Node 24.22.1 and the Chromium of Playwright, on a copy of the files of this change:

| Check | Result |
| --- | --- |
| Unit tests, 269 files in four parts | 3,435 tests. 3,433 passed. The two others are explained below and pass after the repair |
| Browser tests, all files on a desktop and a phone, in three parts | 614 tests ran, 38 are for the other size only. 596 passed at first. The 18 others were repeated and pass: 16 expected the old texts of the guide site, 2 found the fault of the order screen below |
| The new browser tests against the site of `c49c6f9` | They fail there, apart from two that only guard what already worked |
| Side by side with Angular, 275 scenarios | 0 differences without a rule. The new rules are in the [known differences](../../../docs/parity/known-differences.md) |
| `test:consumer` | Passes: types, server rendering, 117 entries, 261 bytes for an import without a component |
| `typecheck`, `lint`, `format:check` of the changed files, `pattern:check`, `parity:check -- --offline`, links | Pass |

The checks found three faults of this change and one unsteady test before the commit, all repaired:

- The new arrow of `SdSelect` used `suffixIcon`, which Ant Design 6 reports as deprecated in the console. It uses `suffix`, and a unit test looks at the console.
- The lines in the drawer of an order could be scrolled on a phone, but not with the keyboard. They are cards there.
- The menu of a kanban card stood lower than its title. It stands in the corner of the card.
- The totals test of the table, which is older, read the console before the report had come on a busy computer. It now waits for it.

The file explorer had one more fault that the review does not name: between 720 and 800 pixels the names ran under the icons.

Not tried: a real iPhone or Safari, Firefox, a printer, a screen reader, and Next.js.

## Recovery

The change has no migration. To take it back, revert its commits on `codex/core-react-roadmap`. The site on Pages still shows the version of the [third deployment](../../../docs/roadmap/checkpoints/P09-PAGES-PORT.md#third-deployment).
