# Changelog

## 1.0.0 · First npm release

The first version on npm. Install it with `npm install @sdcorejs/react antd@^6.7.4`. The repository is now `sdcorejs/sdcorejs-react` and the showcase is at https://sdcorejs.github.io/sdcorejs-react/. Changes since the 0.1.0-beta.0 preview follow.

Changed defaults, worth a visual check in applications that use the preview:

- New colors, IBM Plex Sans first in the font stack, control heights of 28, 36 and 44 px, 8 px control corners and one focus indicator: an outline with a gap on buttons and choices, and a primary edge inside a soft ring on text editors. The `control-ring-error-focus` color token holds the deeper ring of a focused invalid editor. The library does not ship the font. Load it in the application, or the system font is used.
- `SdButton` defaults to the medium size.
- `SdModal` uses fixed widths of 400, 520, 720 and 960 px for `sx`, `sm`, `md` and `lg`. The modal and drawer footer aligns its actions to the right.
- Number columns in `SdTable` align to the right unless the column sets `align`.
- `SdCheckbox` draws 16 and 20 px squares at the medium and large sizes.
- The time, tree selection and badge pickers open under their field instead of in a dialog.

Changed requests of `SdApiService`, to match the Angular package:

- A request sends `Accept: application/json, text/plain, */*` unless you set the header, and writes a space in `params` as `%20`.
- A successful response that is not valid JSON rejects with `SdApiHttpError`. Its `body` has the text. Before this it was a `SyntaxError`.
- `timeout: 0` means no limit. Requests that differ only in the order of their parameters share one result.

Changed automation ids, to match the Angular package. Update selectors in end-to-end tests:

- `SdModal` and `SdSideDrawer` use `components-modal-<autoId>` and `components-side-drawer-<autoId>`.
- `SdTimeRange` uses `forms-time-range-<autoId>`, with `-from` and `-to` for its two fields.
- `SdTreeSelect` uses `forms-tree-select-<autoId>`.

Added:

- `SdView`, `SdSection`, `SdBreadcrumb`, `SdTabGroup`, `SdStepper`, `SdSplitter`, `SdAnchor`, `SdQuickAction`, `SdJobProgress` and `SdWindow`. `SdModalResizable` is the earlier name of `SdWindow` and is deprecated.
- `SdNotifyService`, `SdConfirmService`, `SdViewportService` and `SdUnsavedChangesService`, each with a hook. `SdServicesProvider` shows their messages and questions. Put it inside `SdCoreProvider`. An inner provider shares these four services with the outer one.
- `SdTooltip`, `SdHoverCopy`, `SdHref`, `SdScroll`, `SdDesktop` and `SdMobile` from `@sdcorejs/react/directives`.
- Format functions, `useSdFormat`, `sdSafeHtml` and `SdTimeDifferent` from `@sdcorejs/react/pipes`.
- `interceptors` of `SdServicesProvider`, with `SdNoInternetInterceptor` and `SdUnauthorizedInterceptor`. `SdGlobalErrorHandler` and its hook handle errors that no code handled.
- `SdExcelService` from `@sdcorejs/react/services/excel`. It needs the optional peer dependency `exceljs`.
- URL, text search and HTML helpers, `SdUtilities`, `readSdTokens` and `combineReadStates` from `@sdcorejs/react/utilities`.
- `SdNotifyService.show` shows a message at once and returns the function that removes it.
- `title` of `SdModal` accepts a React node.
- `SdTaskService` and `useSdTask` follow jobs on the server by polling, server-sent events or manual updates.
- `renderLabel` for `SdSelect`, `SdAutocomplete`, `SdTime` and `SdTimeRange`, and `renderView` for the two time fields.
- Flags such as `disabled` and `required` accept an empty string and text such as `"false"` in the segmented, switch, text area, time, tree selection, select and autocomplete fields.
- More icon names work in every component, including Lucide names.
- `SdTable`: a filter bar (`filter.mode`), quick search (`filter.quickSearch`), actions for selected rows (`selector.actions`, `selector.message`) and phone cards (`mobile`).
- `SdInput.prefix`, `SdTree.selectionCounts` and common periods in `SdDateRange`.

Fixed:

- `data-invalid` of `SdDate` and `SdDatetime` follows the visible error, as in the other fields.
- `SdRadio`, `SdCheckbox` and `SdSwitch` show no error while their own label is pressed. In a centered dialog the error moved the label and the click was lost.

## 0.1.0-beta.0 · Showcase preview

- The showcase uses the package version for its header and local installation instructions on desktop and mobile.
- The static build supports GitHub Pages project paths, including asset loading, direct links and reloads.
- This preview has no npm release. Check the [parity tracker](docs/angular-parity.md) before adopting a component.

## 0.1.0-alpha.0 · Development snapshot

- Added an ESM library with TypeScript declarations, opt-in CSS, five locales, theme configuration and scoped providers.
- Added standalone labels, accessible time-only and range editors, and local calendar value transformations.
- Added controlled form fields, selection, action menus, guarded overlays, status feedback, table and tree adapters.
- Added scoped HTTP, loading, storage, cache and graph persistence, plus local customer and product workflows.
- Added an interactive API reference, Angular inventory checks, packed consumer verification, Vitest and Chromium coverage.
- This is an initial alpha. No stable compatibility claim or automatic upgrade from Angular is available. Read the [compatibility notes](docs/parity/known-differences.md) before adoption.
