# Changelog

## 1.0.0 · First npm release

The first stable version on npm. Install it with `npm install @sdcorejs/react antd@^6.7.4`. The repository is now `sdcorejs/sdcorejs-react` and the showcase is at https://sdcorejs.github.io/sdcorejs-react/. Applications that use the beta start with the breaking changes. The rest lists what is new since the 0.1.0-beta.0 preview, which was never on npm.

Breaking changes since `1.0.0-beta.0`, the only earlier version on npm:

- **Table filters**, ported from Angular `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`. `filter.quickSearch` is now `filter.search` (`containFields`, `equalFields`, `placeholder`, `filters`, `hideTerm`). The loader reads the keyword from `request.search.term` instead of `request.quickSearch`. `onFilter` receives `{ searchValid }` as a second argument, and `items()` is not called while a required field is empty. A text column filter applies on Enter or when the field is left, not on every key.
- **Icons**: `@ant-design/icons` is replaced by `lucide-react`, now a dependency. Material and Ant icon names keep working through a name map; an unknown name shows a question mark. Icons inside Ant Design's own components are unchanged.
- **Event names** lose the `Sd` prefix: `onSdCancel` → `onCancel`, `onSdRetry` → `onRetry`, also `onSelection`, `onReadStateChange`, `onClosed`, `onFocusForceBlur`, `onCloseError`, `onAction`, `onAdd` and `onItemActivate`. Names that would clash with DOM events keep it: `onSdChange`, `onSdFocus`, `onSdBlur`, `onSdKeydown`, `onSdPaste`, `onSdCompositionStart` and `onSdCompositionEnd`.
- **Escape closes `SdModal`** by default, through `beforeClose`, as in Angular. Set `disableEscapeClose`, or `enableBackdropClose={false}`, for a dialog that must stay.
- **`SdButton` with both `onClick` and items** splits into a command and an arrow that opens the menu. Before, the button opened the menu and never called `onClick`. With `openOnHover` it stays one button.
- **Leaving with unsaved changes** opens a dialog with "Stay", "Discard changes" and, when every changed part can save, "Save and leave". Before, the browser asked. `core.service.unsaved-changes.message` is now a statement without the question.
- **The action of a message** of `SdNotifyService` closes that message.
- **`SdScanInput` is removed**, with the entry point `@sdcorejs/react/forms/scan-input`, `SdScanDecoderContext`, its types and the `core.component.scan-input.*` texts. The library has no replacement.
- **Table**: `data-autoid` of a filter under a column title is `…-inline-<field>`, and of the filter icon `…-filter-trigger-<field>`, as in Angular. Both were `…-filter-<field>`. Update tests that use them. `SdTableColumn` can be a group now. Use `SdTableColumnNormal` where your code reads `cell`, `width` or `filter` of a column.
- **Table cells**: an empty cell shows `--`, and a boolean column a green or red badge, as in Angular.
- **Table while it reads**: the rows of the last read stay on screen, marked with `aria-busy`, until the next ones are here. Before, a loading text took their place. Phone cards use a filter sheet in place of the query bar, so `filter.queryBar` does not change phones any more.
- **`request.visibledColumns`** of the table loader is now `request.visibleColumns`.
- **What was deprecated in the beta is gone.** `SdModalResizable`, with its entry point and the texts `core.component.modal-resizable.*`: use `SdWindow`. `min` and `max` of `SdChip` and `SdChipCalendar`: use `minCount` and `maxCount`. `autoCache` of `SdApiService`: use `dedupe`. `disableBackdropClose` of `SdConfirmService`: use `enableBackdropClose`, which has the opposite meaning. `adaptLegacySdCacheCallbacks` and `SdLegacyCacheCallbacks`: use the callbacks of `ISdCacheConfiguration`.
- **`labelPlacement`, `floatLabel` and `SdLabelPlacement`** are gone. They had no effect. A label always stands above its field.
- **Weeks start on Sunday** in the calendars of the date fields in English, Japanese and Korean. In Vietnamese and Chinese they still start on Monday.
- **The title of `SdSection` is a heading** of level 2 for screen readers. `headingLevel` sets another level or `'none'`. A test that finds a heading by its role can find more of them now.
- **`SdSelect` never shows the bare value** when its item is not in the list. It says "Not found", or "Name not loaded" when reading failed. It is still the same model.
- **The filter sheet of a phone table** has Back beside Apply in its footer, and Apply takes the edits of every filter at once. `data-autoid` `…-done` is gone. The text `core.component.table.mobile.done` too.
- **Types of events**: `SdCheckbox` and `SdSwitch` give a `boolean` in `onModelChange` and `onSdChange`, and `SdRadio` an `SdRadioValue` in `onSdChange`. A handler that takes `unknown` still fits.

Added to `SdTable` since `1.0.0-beta.0`, ported from Angular `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`. See [sd-table.md](projects/sdcorejs-react/components/table/sd-table.md).

- **Setup by users** (`config.visible`): a window to show, hide, reorder, rename, fix and shorten columns, set their width, and pick the filter form and its fields. `key` keeps the choices in this browser.
- **Resizing** (`config.resizable`, `config.onResize`, `minWidth`, `maxWidth`) and `filler`, an empty column that takes the space left over.
- **Grouped columns** (`type: 'children'`), **details below a row** (`expand`), **row numbers** (`index`) and `cell.truncate`.
- **Commands** with icons, menus (`children`), and `title`, `icon`, `disabled` and `hidden` as functions of the row.
- **State in the address** (`syncQueryParams`), and `sdTableQueryParams` to build a link to a table.
- **Kept filters**: `filter.key` and `filter.cacheable`.
- **Tree rows** (`tree`), read at once or when a row opens, and **groups of rows** (`group`) that close and select together.
- **Totals** (`aggregate` of a column and of the table) of the page or of every filtered row, with subtotals of groups and branches.
- **Another order of rows** (`rowReorder`), with the mouse or the keyboard.
- **Badges** (`useBadge`), **copy buttons** (`cell.copiable`) and **HTML** (`htmlTemplate`) in cells and command menus.
- **Export** (`export`) of every filtered row to Excel or CSV, or through the application. `ref.exportExcel`, `ref.exportCSV` and `ref.exportCustom` start it from code. Excel needs the optional package `exceljs`.
- **Phones**: filters, sorting, tools and row commands of phone cards open as sheets from the bottom, and Back closes them. A tap selects a card or opens its commands. Cards show details and pull to refresh. `mobile.autoTemplate` of `SD_TABLE_CONFIGURATION` makes cards for tables without a template.
- **Loading** (`loading`): grey shapes before the first rows, and the last rows stay while the next ones load. **Reload** (`reload`) adds a button and `onReload`.
- **Height** (`style.maxHeight`, `style.minHeight`) with a header and totals that stay in view, and `style.rowCss`.
- **Your own content**: `footer` of a column, `command.header`, `searchRight`, and `renderState` for a failed read or a table without rows.
- `SD_TABLE_CONFIGURATION` sets the defaults of every table below it. `configurationKey` picks a named set.
- `SdNavigationProvider` from `@sdcorejs/react/core` connects links, menus and `syncQueryParams` to the router of the application. See [navigation](projects/sdcorejs-react/core/README.md#navigation).

Ported from Angular 3.15, `f10b971025987dfb682b3d4e5f158461ea9ccb2f`:

- **`link`, `queryParams` and `target`** of [`SdButton`](projects/sdcorejs-react/components/button/sd-button.md) and `SdButtonItem`: the button is a real link, so it opens in a new tab. The router of `SdNavigationProvider` opens it in the page.
- [`SdOperatorGroup`](projects/sdcorejs-react/components/operator/sd-operator.md#sdoperatorgroup): every operator as a chip, for a place with room.
- **The place of messages**: `notify` in the configuration of `SdServicesProvider` picks one of six places and the distance to the edges, also for phones alone. See [sd-notify.md](projects/sdcorejs-react/services/notify/sd-notify.md).
- **`SdInputNumber` takes both separators.** `49.5` and `49,5` are 49.5 in both formats, typed or pasted, and the decimal key of the numeric keypad works. Before, one of them became 495. The same holds for a number on a chip of `SdQueryBar`.
- **Phone tables**: another page starts at the top of the table, a filter shows its operators as chips, and the setup window fits a finger.
- **The tab router** keeps the `#part` of an address, and `closeOthers()` stops when the tab to keep is replaced.
- Smaller repairs: the pager writes numbers in the format of the language, `+N` stays visible on a long chip of `SdQueryBar`, one Escape closes the menu of the narrow sidebar V4, and the find bar of `SdPreviewPdf` does not cover a match.

Added to `SdTree` since `1.0.0-beta.0`, ported from the same commit. See [sd-tree.md](projects/sdcorejs-react/components/tree/sd-tree.md).

- **Navigation** (`navigation`, `activeId`, `onActivate`): a press or Enter opens an item. The arrow keys, Home and End move between rows.
- **Search** in the loaded items (`ref.filter`) or on the server (`tree.onSearch`), with marked matches.
- **Commands** in a menu per row, and **actions** in a bar for the selected items.
- `ref.reveal` opens the way to an item, also when `tree.onResolvePath` has to find it. `expand`, `collapse`, `reloadNode` and `focusNode` are new too.

Files and documents, ported from the same commit:

- [`SdUploadFile`](projects/sdcorejs-react/components/upload-file/sd-upload-file.md) for images and documents, with limits, another order, a viewer and a line form for table cells. `SdUploadFileProvider` tells the fields how to send, read and save files.
- [`SdImportExcel`](projects/sdcorejs-react/components/import-excel/sd-import-excel.md): a dialog that reads an Excel file, shows the rows with errors and gives the right ones to the application. It needs the optional package `exceljs`.
- [`SdPreviewImage`, `SdPreviewVideo` and `SdPreviewPdf`](projects/sdcorejs-react/components/preview/sd-preview.md). The PDF viewer has search, an outline, selectable text and printing. It needs the optional package `pdfjs-dist` 6.5.
- [`SdFileExplorer`](projects/sdcorejs-react/components/file-explorer/sd-file-explorer.md): folders and files of any storage, with a tree, search, preview, upload, download, share links and moving.
- [`SdEntityPicker`](projects/sdcorejs-react/forms/entity-picker/sd-entity-picker.md): a field for one or several entities, picked from a table with search.
- [`SdAuditDiff`](projects/sdcorejs-react/components/audit-diff/sd-audit-diff.md): the changes between two versions of an object. `sdBuildAuditDiff` gives them as data.

Sign-in, permissions and saved views, ported from the same commit:

- [`SdPermissionProvider`, `SdPermission` and `SdPermissionGuard`](projects/sdcorejs-react/modules/permission/sd-permission.md) show parts and pages by the permission codes of the user, from one or several sources.
- [`SdAuthProvider`, `SdAuthGuard` and `SdPortalGuard`](projects/sdcorejs-react/modules/auth/sd-auth.md) connect the sign-in of the application.
- [`SdKeycloakProvider` and `SdKeycloakInterceptor`](projects/sdcorejs-react/modules/keycloak/sd-keycloak.md) sign in with Keycloak and send the token to chosen addresses. They need the optional package `keycloak-js` 26.
- [`SdIcon` and `SdIconProvider`](projects/sdcorejs-react/modules/icon/sd-icon.md): icons by name, your own Lucide icons, other names, sizes and lines for the whole application.
- [`SdViewTabs`](projects/sdcorejs-react/components/view-tabs/sd-view-tabs.md): saved views above a list, with counts. Users save, rename, share and delete their own.
- [`SdTabRouterOutlet`](projects/sdcorejs-react/components/tab-router/sd-tab-router.md) opens every page in a tab of its own and keeps its state. It works with any router. `useSdTab` names a tab, and unsaved changes are asked about before it closes.
- [`SdAutoidInspector`](projects/sdcorejs-react/components/autoid-inspector/sd-autoid-inspector.md) lists the test IDs of a page, finds missing and repeated ones and exports them for test authors.

Layout, ported from the same commit:

- [`SdLayout`](projects/sdcorejs-react/modules/layout/sd-layout.md): the frame of an application, with a sidebar in four versions, phone forms, search, pinned and recent pages, badges, the account menu and a switch between stores or companies. It shows each user the entries of their permissions. `SdForbiddenPage`, `SdNotFoundPage` and `SdHomePage` are ready pages.
- [`SdPage`, `SdPageDetail` and `SdPageForm`](projects/sdcorejs-react/modules/layout/sd-page.md): the frame of a page, with a table of contents, a second column and a footer. `useSdPageFormLeave` asks before a form is left.
- [`SdPageList`](projects/sdcorejs-react/modules/layout/sd-page-list.md): a page with one table that fills the window. Opening a record keeps the list, its scroll position and the focus.

Builders, ported from the same commit:

- [`SdCodeEditor`](projects/sdcorejs-react/components/code-editor/sd-code-editor.md): short pieces of JSON, TypeScript, HTML, CSS or SCSS with colors, to read or to edit. The colors need the optional package `prismjs`.
- [`SdApiContractBuilder`](projects/sdcorejs-react/components/api-contract-builder/sd-api-contract-builder.md): describes an API with its input, request, response and output, and checks it. `validateSdApiContract` and `serializeSdApiContract` also work without a component.
- [`SdFormBuilder` and `SdFormRender`](projects/sdcorejs-react/components/form-generic/sd-form-generic.md): an author puts a form together, and the application stores it as JSON and shows it to fill in or to read. With pages, conditions, lists of the application, checks and buttons.
- [`SdGenericRoutes`](projects/sdcorejs-react/modules/generic/sd-generic.md): list, detail, create, update, Excel import and configuration screens for any entity, from the schema of the backend. The application writes one adapter for each backend. Import it from `@sdcorejs/react/modules/generic` or the package root.

Planning, ported from the same commit:

- [`SdCalendar`](projects/sdcorejs-react/components/calendar/sd-calendar.md): events by month, week, day or as an agenda. Users draw, move and stretch them with the mouse, a finger or the keyboard, and the application accepts or refuses each change. Repeated events, holidays, working hours and time zones are included.
- [`SdScheduler`](projects/sdcorejs-react/components/scheduler/sd-scheduler.md): rooms, vehicles or people in rows, and their events along a day, a week or a month, or one cell per day as in a time sheet.
- [`SdDispatchBoard`](projects/sdcorejs-react/components/dispatch-board/sd-dispatch-board.md): jobs that wait beside the scheduler of those who take them, with suggestions and the load of each resource.
- [`SdKanban`](projects/sdcorejs-react/components/kanban/sd-kanban.md): cards in columns by status, from the application or in pages from a backend.
- [`SdTimeline`](projects/sdcorejs-react/components/timeline/sd-timeline.md): what happened to a record, by day, with comments and changes of fields.
- [`SdOrgChart`](projects/sdcorejs-react/components/org-chart/sd-org-chart.md): a tree of cards from the top down, with branches that close.
- [`SdMapPanel`](projects/sdcorejs-react/components/map-panel/sd-map-panel.md): a list in step with a map. The application brings the map engine through an adapter.

Texts, pictures, print and the AI chat, ported from the same commit:

- [`SdEditor`](projects/sdcorejs-react/components/editor/sd-editor.md): a field for formatted text, with tables, links, colors and pictures that go up when the form is saved. Content that it cannot hold stays as it is and can only be read. It needs the optional `@tiptap` packages 3.31, which load with the first editor.
- [`SdMiniEditor`](projects/sdcorejs-react/components/mini-editor/sd-mini-editor.md): a short editor for comments, in HTML or Markdown, with names behind a marker such as "@".
- [`SdEditorEngine` and `SdEditorSurface`](projects/sdcorejs-react/components/editor-engine/sd-editor-engine.md) in their own entry point, for editors of your own.
- [`SdImageEditor`](projects/sdcorejs-react/components/image-editor/sd-image-editor.md): crop, turn, mirror and resize a picture, and get a file in the format and size that you need.
- [`SdBarcode`](projects/sdcorejs-react/components/barcode/sd-barcode.md): Code 128 and EAN-13. QR codes come from an encoder of the application.
- [`SdPrintSheet`](projects/sdcorejs-react/components/print-sheet/sd-print-sheet.md): sheets of labels, rolls and documents that print in their real size, from the browser or through your own printer service.
- [`SdAiChat`](projects/sdcorejs-react/components/ai-chat/sd-ai-chat.md): a chat with an assistant as a panel, page, bubble, dialog or part of the page. Answers come in part by part. Suggested changes of a form are applied by the application, and can be taken back.

Sample screens, ported from the same commit:

- [`SdPatternRoutes`](projects/sdcorejs-react/modules/pattern/sd-pattern.md): lists, details, forms, steps, a 360° profile and an inbox for approvals on fixed sample data, with their rules and their code to copy. They have their own entry point `@sdcorejs/react/modules/pattern`, and no application has to install them.
- `SdSideDrawer` takes own content and actions in its header with `headerLeft` and `headerRight`.
- `SdTableRef.select(items, selected)` changes the selection of a table from code.
- An `SdTab` without content has no panel, for tabs that choose something shown elsewhere.
- Links of `SdCard` (`link`), `SdView` and a viewed `SdRadio` open with the router of `SdNavigationProvider`, as in Angular. Another site opens in a new tab.
- A field with `hideInlineError` keeps its height when its error shows.
- `SdPreviewPdf` tells each page once while its pages scroll, and saves the bytes of a file that does not open. Letters typed right after Ctrl+F reach the search field.
- A number card of `SdCard` says that its value did not load. A loading card has no empty heading, and no longer shrinks to a line where cards fit their content.
- `items` of `SdTable` gets `isExported: true` when the rows are for a file.
- A single choice of `SdSelect` keeps its place in a list that fits `limit`. It no longer jumps to the top.
- `applySelection()` and `cancel()` of `SdTreeSelect` give the focus back to the field.

Also added since `1.0.0-beta.0`:

- `SdTable` filters: a search bar with fields above the table (`filter.search.filters`: text, number, boolean, date, date range, values, lazy values and custom), a query bar mode (`filter.mode: 'query-bar'`), `filter.applyOn`, required fields, saved filters (`filter.savedFilters`), filters for `date`, `datetime`, `time`, `values` and `lazy-values` columns, `ref.setFilter()` and `SdConvertToPagingReq`.
- `withActions` of `SdConfirmService`: a question with a button for each answer.
- `canSave` of `useSdUnsavedChanges`, for a form that has invalid fields.
- `SdTime` and `SdTimeRange` complete digits typed without a colon, such as `0905` and `930`. `sdCompleteTimeDigits` does the same for your own field.
- `disableEscapeClose` and `ariaLabel` of `SdModal`, and `ariaLabel` of `SdSideDrawer`.
- `SdQueryBar` from `@sdcorejs/react/components/query-bar` and `SdQueryBuilder` from `@sdcorejs/react/components/query-builder`.

Changed defaults, worth a visual check in applications that use the preview:

- New colors, IBM Plex Sans first in the font stack, control heights of 28, 36 and 44 px, 8 px control corners and one focus indicator: an outline with a gap on buttons and choices, and a primary edge inside a soft ring on text editors. The `control-ring-error-focus` color token holds the deeper ring of a focused invalid editor. The library does not ship the font. Load it in the application, or the system font is used.
- `SdButton` defaults to the medium size.
- `SdModal` uses fixed widths of 400, 520, 720 and 960 px for `sx`, `sm`, `md` and `lg`. The modal and drawer footer aligns its actions to the right.
- Number columns in `SdTable` align to the right unless the column sets `align`.
- `SdCheckbox` draws 16 and 20 px squares at the medium and large sizes.
- The time, tree selection and badge pickers open under their field instead of in a dialog.
- Numbers in the cells and totals of `SdTable` and in the preview of `SdImportExcel` follow `format.number` of the configuration, like the number fields. The default is `1,234,567.89` in every language. Set `format: { number: '1.234.567,89' }` for the Vietnamese form.
- `SdTable` says which rows are on screen under every table with rows, also when they fit one page, as in Angular.
- The bar for selected rows of `SdTable` stands under the rows in place of above them.
- An error of text that is not finished, such as `08:` in `SdTime` or a text under `minlength` in `SdInput`, shows when the field is left or after Enter, in place of at the first key. `form.invalid` does not wait.

Changed requests of `SdApiService`, to match the Angular package:

- A request sends `Accept: application/json, text/plain, */*` unless you set the header, and writes a space in `params` as `%20`.
- A successful response that is not valid JSON rejects with `SdApiHttpError`. Its `body` has the text. Before this it was a `SyntaxError`.
- `timeout: 0` means no limit. Requests that differ only in the order of their parameters share one result.

Changed automation ids, to match the Angular package. Update selectors in end-to-end tests:

- `SdModal` and `SdSideDrawer` use `components-modal-<autoId>` and `components-side-drawer-<autoId>`.
- `SdTimeRange` uses `forms-time-range-<autoId>`, with `-from` and `-to` for its two fields.
- `SdTreeSelect` uses `forms-tree-select-<autoId>`.

Added:

- `aria-label` for every component that had `ariaLabel`, and for `SdButton`, `SdBadgePicker`, `SdUploadFile`, `SdTimeRange` and `SdDateRange`. Before, TypeScript accepted it and nothing happened. `ariaLabel` keeps working.
- `unfinished` and `onReset` of `useSdFormControl`, for fields of your own that write text before they have a value.
- The color tokens `black` and `black-contrast`.
- `SdView`, `SdSection`, `SdBreadcrumb`, `SdTabGroup`, `SdStepper`, `SdSplitter`, `SdAnchor`, `SdQuickAction`, `SdJobProgress` and `SdWindow`.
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
- `eager` and `exactIndex` of `SdTabGroup`, `eager` of `SdStepper` and `preserveContent` of `SdSection`, for content that has to stay mounted.
- `isLoaded` of `SdPermissionService`.
- `SdTable`: actions for selected rows (`selector.actions`, `selector.message`) and phone cards (`mobile`). The filters are listed above.
- `SdInput.prefix`, `SdTree.selectionCounts` and common periods in `SdDateRange`.

Fixed, found by the review before the release:

- A missing optional package is easier to find. The errors of `SdEditor`, `SdMiniEditor`, `SdPreviewPdf`, `SdCodeEditor` and `SdExcelService` have the address of the guide with the command to install it, and `SdPreviewPdf` also writes to the console. The [README](README.npm.md#gói-cài-thêm) lists the packages.
- Tab in an open `SdSelect` with several choices no longer changes them. It closes the list and goes to the next field.
- The error of `SdTime` and `SdTimeRange` stands under the field. It covered the label.
- `form.reset()` also empties text that is no date or time yet. The form stayed invalid.
- The time panel opens at the time of the field in place of at 00:00.
- The text of a field has 16 px on a touch screen, so an iPhone does not zoom in.
- Rows of `SdSelect` drawn by the application keep the colors of the theme.
- `SdTable`: the first tick does not move the rows, a larger page keeps the page size on offer, another page starts at its first row, the filter icon of a number column stands under its title, filters for two dates and for an operator have room for their text, and a table in a grid or flex box no longer gets wider than the screen.
- A page inside `SdLayout` prints whole, with every row of its table. Only the visible part came out.
- Sample screens: the order form does not scroll sideways on a phone, and an approval has the whole width on a tablet.
- `SdCard` shows the same icons as every other component, and those of `SdIconProvider`. Many names gave the picture for "unknown".
- The color `black` is readable in the dark theme.
- Marks above capital letters, as in "Ế" and "Ổ", are no longer cut in buttons, chips, badges and the toolbar of the editor.

Smaller faults from the same review:

- `SdTable` goes to the last page that is left when the rows of the last one are gone, for example after a delete. Titles and filters of a table on a touch screen line up, the title of a number column stands above its numbers, and rows have whole pixels, so the line of a pinned column is no longer lost.
- `SdDate` reads a pasted `2026-12-28` or `1/2/2026` as a whole date. `SdDatetime` writes the separators while digits come in.
- Enter in `SdDate`, `SdDatetime` and `SdDateRange` submits the form around the field, as in the other fields. A range that ends before it starts has its own message.
- The message of an inline `validator` no longer blinks when the parent renders.
- `SdDateRange`: one outline for the focus, the arrow in the middle of the two dates and a clear button as high as the others.
- The counter of `maxlength` takes no line of its own under the field.
- The last icon of every field stands at the same distance from the edge, and `SdSelect`, `SdAutocomplete` and the pickers share one arrow. The sizes `sm` and `lg` also work in `SdEntityPicker`, `SdBadgePicker`, `SdChip` and `SdChipCalendar`.
- Fields that are disabled look the same in every component, and a locked field shows no placeholder.
- The chips of a `SdSelect` with several choices stand in the middle of a taller touch field.
- `SdRadio` and `SdSwitch` show their choice in the high contrast mode of Windows.
- `SdKanban`: with a mouse, the menu of a card lies over the text, so the text has the whole width of the card.
- `SdBreadcrumb` goes on in a second line on a narrow screen. Its links shrank to a letter. The "…" is a button that shows every level.
- `SdTabGroup` and `SdTabRouterOutlet` scroll their tabs with the mouse wheel and show where more tabs are.
- Messages of `SdNotifyService` that need more room than the window has scroll. Their close button and links are larger on a touch screen.
- `SdModal` without a title keeps room for its close button. `width="xs"` is the same as `sx`.
- `SdStepper`: a vertical stepper uses the whole width, its line no longer runs through a number when a title wraps, and the line of finished steps has the color of the stepper.
- `SdAnchor` follows the page again after a jump in browsers without the `scrollend` event.
- `SdFileExplorer`: the bar for the selected files stands below them. The first tick moved the files down. Its narrow layout starts at 800 px, before the rows get twice as high.
- `SdQueryBuilder` scrolls sideways inside a narrow place in place of being cut.
- `SdPreviewImage` has the right icons for its buttons, and `SdPreviewVideo` says when there is no video.
- `SdMapPanel`, `SdDispatchBoard`, `SdKanban`, `SdAvatarGroup`, `SdInform`, `SdPrintSheet`, `SdFormRender` and the editors: colors, edges, sizes and distances that did not fit the rest.
- `SdSelect` and `SdAutocomplete` say that nothing matches the text, in place of "no data".
- Every text writes "hủy", "xóa" and "khóa" the same way in Vietnamese. Labels in view mode keep one distance to their value.
- Sample screens: focus goes to the title after a move by keyboard, a record that is not there has a way back to its list, the drawer of an order has its lines and a link to its page, and the preview of an import is a list of cards on a phone.

Accessible names and descriptions:

- An editor shows a description of the properties, events and methods of the components.
- `SdTable` and `SdTree` accept `aria-label`. The tree says which rows are disabled and that several can be selected. A screen reader reads the status of `SdJobProgress` when it changes, and no longer each percent.
- `SdBreadcrumb` is called "Đường dẫn" in the language of the page, in place of "Breadcrumb".

Package:

- The files of components start with `'use client'`, for frameworks with React Server Components. It has not been tried with Next.js.
- The types of the package root no longer need `pdfjs-dist`. `@sdcorejs/react/package.json` can be imported, and tools that read only the `default` condition find every entry.
- `@sdcorejs/utils` is needed from 1.3.2, and `lucide-react` from 1.94.0.
- The [README](projects/sdcorejs-react/README.md) names the browsers: Chrome and Edge 114, Safari 17 and Firefox 125 or later. The tests run in Chromium only.

Fixed:

- An `isDirty` function that throws no longer breaks `useSdUnsavedChanges` or lets the page close without a question. Two calls of `confirmLeave` at the same time share one question.
- A modal, sheet or side drawer without a title has a name for screen readers.
- A question that opens over a form that is still sliding in focuses the safe answer. On a phone the focus went to the main one.
- `SdSplitter` reports a layout only when it changed.
- `SdInputNumber` blocks letters typed with AltGr or Option, and leaves keys to an input method.
- The choices of `SdSegmentedComponent` have space between the icon and the text.
- The label of `SdRadio`, `SdCheckbox` and `SdSwitch` in view mode looks like the label of the text fields.
- `data-invalid` of `SdDate` and `SdDatetime` follows the visible error, as in the other fields.
- `SdTable` asks again for the label of a lazy value that had no answer, with the next read. Before, such a cell showed the raw value until the page was left.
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
