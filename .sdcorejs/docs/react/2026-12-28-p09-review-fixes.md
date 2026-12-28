---
artifact_id: execution-p09-review-fixes
artifact_kind: execution-doc
change_ref: react-release-1-0-0
source_spec: .sdcorejs/specs/react/2026-12-15-05-16-core-react-roadmap.md
source_plan: .sdcorejs/plans/react/2026-12-22-remaining-port.md
commit_policy: with-change
owner: sdcorejs-repair-loop
---
# Development checkpoint · P09-REVIEW-FIXES

| Field | Value |
| --- | --- |
| Phase | P09 |
| Milestone | Repairs after the last review before 1.0.0 |
| Date | 2026-12-28 |
| Branch | codex/core-react-roadmap |
| Previous Git HEAD | 62ab13c |
| Angular commit compared | 085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144 (unchanged) |

Eight readers reviewed `62ab13c` independently: the guide site, forms, tables and data, other components, screens, spacing, CSS and fonts, and the package. The owner chose the two blocking faults and the 19 serious faults of the library for repair. The faults of the guide site, the release workflow, names of the API and the smaller faults are not part of this change.

## Repairs

| Fault | Repair | Regression test |
| --- | --- | --- |
| B1. Tab in an open `SdSelect` with several choices took the highlighted row, or cleared it | Tab closes the list and goes on. Ant Design treats Tab like Enter there | `select.component.spec.tsx`, `release-review.spec.ts` |
| B2. The error of `SdTime` and `SdTimeRange` covered the label | The error has the same frame as in the other fields | `release-review.spec.ts` |
| C1. The first tick in a table moved the rows by the height of the bar | The bar stands under the rows | `table.component.spec.tsx`, `release-review.spec.ts` |
| C2. A larger page hid the choice of the page size and the range | Range under every table with rows, page size as long as it can change something | `table.component.spec.tsx` |
| C3. Another page kept the scroll position | Another page, sort or filter starts at the first row. A reload keeps the place | `table.component.spec.tsx`, `release-review.spec.ts` |
| C4. The filter icon of a number column stood at the other side of the column | Aligned with the title | `release-review.spec.ts` |
| C5. Numbers of a table followed the language, those of the fields `format.number` | Both follow `format.number` | `table.component.spec.tsx` |
| C6. Filters for two dates or with an operator had no room for their text | Minimum widths | `release-review.spec.ts` |
| C7. A table in a grid or flex box got wider than a phone | `min-width: 0` | `release-review.spec.ts` |
| C8. A page in `SdLayout` printed only what was on screen | The page and its table print whole | `release-review.spec.ts` |
| C9. The sample order form scrolled sideways on a phone | The hidden texts of the lines stay inside | `release-review.spec.ts` |
| C10. The sample approval had 300 px for its detail on a tablet | The width of the page decides, not that of the window | `release-review.spec.ts` |
| C11. The time panel opened at 00:00 | It opens at the time of the field | `release-review.spec.ts` |
| C12. `form.reset()` kept text that is no date or time, and the form stayed invalid | `onReset` of `useSdFormControl` | `unfinished.spec.tsx` |
| C13. An error at the first key | `unfinished` of `useSdFormControl`. The error comes after Enter or when the field is left | `unfinished.spec.tsx` |
| C14. Text of 14 px in fields on a phone, so an iPhone zooms in | 16 px, also in the query bar and the editors | `release-review.spec.ts` |
| C15. `SdCard` had its own short list of icons | The icons of every other component | `card.component.spec.tsx` |
| C16. The color `black` on a dark surface | Follows the text color in the dark theme | `release-review.spec.ts` |
| C17. Own rows of `SdSelect` lost the colors of the theme | The popup has a scope of its own | `select.component.spec.tsx` |
| C18. Marks above capital letters were cut | `overflow-x: clip` in place of `overflow: hidden` | `release-review.spec.ts` |
| C19. `aria-label` did nothing in the components that take `ariaLabel`, and TypeScript said nothing | Both names work | `aria-name.spec.tsx` |

## Changes that an application may notice

- Numbers in tables have the form `1,234,567.89` in Vietnamese too, unless the application sets `format.number`. Angular follows the language there.
- A small table has one more line, with the range of its rows, as in Angular.
- An error for text that may still become right comes after Enter or when the field is left. An `inlineError`, the message of a `validator`, a text over `maxlength` and a character that a mask refuses still show at once. Four unit tests and two browser tests expected it at the first key and were changed.
- `black` and `black-contrast` are new color tokens, also in `SD_COLOR_TOKENS`.

## Verification

On one Windows computer with Node 24 and Chromium:

| Check | Result |
| --- | --- |
| Unit tests, 264 files | Run in groups, about 3,280 tests. Eight failed at first: seven because messages of the application waited as well, one because the color list missed the new tokens. Both are repaired, and the files passed when run again |
| Browser tests, 530 on a desktop and a phone size | 489 passed, 32 skipped, 9 failed. Eight of these followed from the change of C13, one from a slow computer. The five tests behind them passed on the final build, with 55 passed and 3 skipped in that run |
| New tests on the code before the repairs | Every repair has at least one test that fails there |
| Types, lint, format, parity (offline), documents of the samples | Passed |
| The npm package in a new application | Passed with React 19.3.1 and Ant Design 6.7.4 |

Not checked: an iPhone or Safari, a printer, a screen reader.

