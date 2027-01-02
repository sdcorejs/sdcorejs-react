# P10 · Angular 3.15

**Angular commit ported: `f10b971025987dfb682b3d4e5f158461ea9ccb2f`.** Files that took code from it say so in their header. To port later changes, diff `f10b97102..HEAD` in Angular and follow [P08](../PHASE-08-SYNC.md).

Date: 2026-12-31 · Plan: [Angular 3.15](../../../.sdcorejs/plans/react/2026-12-30-angular-3-15.md) · Branch: `codex/core-react-roadmap`

The owner approved all five batches on 2026-12-30. The 19 changes of Angular that React did not have are ported. Nothing outside the plan was added. Pull request 29 merged them into `main` on 2027-01-01, and they are on the site since the [sixth deployment](P09-PAGES-PORT.md#sixth-deployment).

## What changed

| Batch | Result |
| --- | --- |
| 1. Wrong values | `SdInputNumber` reads both separators, typed or pasted, and takes the decimal key of the numeric keypad. A number on a chip of `SdQueryBar` keeps its decimals. Another page of phone cards starts at the top of the table |
| 2. Table on a phone | The filter sheet has Back beside Apply. Operators are chips (`SdOperatorGroup`). The setup window fits a finger. The pager writes numbers in the format of the language |
| 3. Links and tabs | `link`, `queryParams` and `target` of `SdButton` and `SdButtonItem`. The pattern screens use them. A tab keeps the `#part` of its address, and `closeOthers()` stops when the tab to keep is replaced |
| 4. Other parts | A place for messages, a text in place of the bare value of a select, the first day of the week by language, a heading for `SdSection`, the count on a long query chip, one Escape in sidebar V4, and a PDF match below the find bar |
| 5. Records | The snapshot has 1,494 symbols: 1,093 verified, 399 that belong to Angular only and two that wait for the owner |

## Visible changes for an application

- Weeks start on Sunday in English, Japanese and Korean.
- The title of `SdSection` is a heading of level 2.
- A select says "Not found" or "Name not loaded" in place of an id.
- The filter sheet of a phone has other `data-autoid` values, and the text `core.component.table.mobile.done` is gone.

## Found by the browser tests

- A link that was disabled and then loading still said `aria-disabled="false"`, because Ant Design writes the attribute itself. It follows both states now.
- The button that takes back a selection of phone cards shared its text with the filter. When Angular renamed that text to "Xóa", the button read like a command that deletes rows. It says "Xóa lựa chọn" now, as in Angular.

## Differences from Angular that stay

- `fragment` is part of `link`: `/orders/1042#payments`.
- `SD_NOTIFY_CONFIGURATION` is `notify` in the configuration of `SdServicesProvider`.
- A select whose list does not hold the value says so for a fixed list too. Angular leaves that field empty, and shows the bare value when the field is only viewed.
- `sd-input-scan` stays out, on the decision of 2026-12-22.

## Checks

See the [execution record](../../../.sdcorejs/docs/react/2026-12-31-p10-angular-3-15.md) for the numbers. Not tried: a real iPhone, Safari, Firefox and a screen reader.
