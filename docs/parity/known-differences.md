# Known differences

React callbacks, render functions, refs and context replace Angular outputs, templates, queries and DI. Angular modules have no runtime role. Preserve the Angular layout, API and behavior. Follow [React control conventions](../conventions/react-controls.md) for Ant Design appearance, animation and interaction states. Field labels stay above ordinary editors. The modal has no added accent divider and the drawer places its close control at the trailing edge. All other unported behavior remains open. Track per-feature omissions explicitly before advancing any baseline.

## Core configuration and localization

The default locale is vi. The host owns language persistence. React uses synchronous overrides and loads all five catalogs eagerly. A standalone locale import only loads that locale. Provider scope uses a wrapper so portals mounted outside it need an explicit CSS scope. Changing the configuration object updates this subtree, including its time zone. See [provider evidence](../../projects/sdcorejs-react/core/README.md).

## Button and input

Follow the [React sizing and contrast rules](../conventions/react-controls.md#sizing-and-contrast) for form controls, action bars and pickers. Angular v19 supplies the layout, public API and interaction behavior. Ant Design supplies the control sizes and typography. Existing consumers can set controlHeightSm, controlHeightMd and controlHeightLg to 32, 40 and 48 respectively through configuration.tokens to retain the former scale. The default heights are 28, 36 and 44 pixels.

The button defaults to the medium size, so it lines up with a medium editor. Angular defaults to small. The button uses a native MouseEvent. Its string icon adapter maps common names. Supply a React node for custom icons. Menu definitions must be direct children or fragments. See [button](../../projects/sdcorejs-react/components/button/sd-button.md).

The input accepts controlled strings with null for explicit clear and undefined for an unset model. React refs expose supported methods. Readonly and disabled also guard imperative clear. The registry manages interaction state, while the caller resets values. The [condition trigger](../../projects/sdcorejs-react/components/operator/sd-operator.md) respects explicit disabled and read-only states. See [input](../../projects/sdcorejs-react/forms/input/sd-input.md).

Text that may still become a value shows its error when the field is left or after Enter, not at the first key. This covers unfinished dates and times, `minlength`, `pattern` and masks. `form.invalid` is true at once, as in Angular. `SdDate` and `SdDatetime` check their text when the field is left. See [unfinished text](../../projects/sdcorejs-react/forms/models/sd-form-control.md#unfinished-text).

A component that needs a name for assistive technology takes `aria-label`. The Angular name `ariaLabel` works as well.

The input uses autocomplete="off" for an unspecified hint. The generated ID fallback in Angular fails the HTML autocomplete-valid accessibility check.

## Time-only editors

[SdTime](../../projects/sdcorejs-react/forms/time/sd-time.md) and [SdTimeRange](../../projects/sdcorejs-react/forms/time-range/sd-time-range.md) keep wall-clock strings and local incomplete text. An anchored panel with hour and minute lists replaces the CDK spinner. It shows only the times allowed by min, max and step, always in 24-hour form. Static labels remain visible. Cross-browser picker interaction and an independent comparison of the full Angular event sequence remain open.

Enter in a date, date-time or range field ends the text and submits the form around it, as in the other fields. A pasted `2026-12-28` or `1/2/2026` is read as a whole date, where Angular takes the digits from the left. SdDatetime writes the separators while digits come in. A range that ends before it starts says so, in place of "invalid date".

The last answer of a `validator` stays until the next one is there when only the function is new and the value is the same. A function written in the JSX is new at each render, and the message would blink.

## Dialogs and tables

[SdModal](../../projects/sdcorejs-react/components/modal/sd-modal.md) maps its named widths to fixed pixels in place of viewport percentages. The footer of the modal and drawer aligns its actions to the right and offers a slot for an action on the other side.

[SdTable](../../projects/sdcorejs-react/components/table/sd-table.md#current-differences) goes to the last page that is left when the rows of the last one are gone, for example after a delete. Angular shows an empty page there. It aligns number columns to the right, including their header. Set `align` to keep a column on the left. Commands stand at the end of the row by default. A stored setup survives a change of the option, and users can resize the columns of a group. A dragged row moves inside its group. Angular counts the group headings as rows, so there another row moves, or none. A command of a phone card closes its sheet before it runs, and a card has no tab stop of its own. Exports reject when they fail. Numbers follow `format.number` of the configuration in cells, totals and files, while Angular follows the language there. The bar for selected rows stands under the rows. Phone cards need `mobile.template`, or `mobile.autoTemplate` of `SD_TABLE_CONFIGURATION`, as in Angular.

## Files and documents

The guides of [import](../../projects/sdcorejs-react/components/import-excel/sd-import-excel.md#differences-from-angular), [upload](../../projects/sdcorejs-react/components/upload-file/sd-upload-file.md#differences-from-angular), [viewers](../../projects/sdcorejs-react/components/preview/sd-preview.md#differences-from-angular), [file explorer](../../projects/sdcorejs-react/components/file-explorer/sd-file-explorer.md#differences-from-angular) and [entity picker](../../projects/sdcorejs-react/forms/entity-picker/sd-entity-picker.md#differences-from-angular) list their differences. PDF.js is an optional package, and the application gives the address of its worker. The option of the file explorer may be new on every render, so another storage needs another `key`.

## Sign-in, permissions, icons and saved views

A provider with a `configuration` prop takes the place of each `provideSd…` function and injection token. Guards are components with `fallback` and `loading`, so they work with any router. `SdPermission` replaces `*sdPermission`. Permissions that finish loading after `reset` are dropped, and with several sources the `onForbidden` of the source that refused runs. The guides of [permissions](../../projects/sdcorejs-react/modules/permission/sd-permission.md#contract), [sign-in](../../projects/sdcorejs-react/modules/auth/sd-auth.md#contract), [Keycloak](../../projects/sdcorejs-react/modules/keycloak/sd-keycloak.md#contract), [icons](../../projects/sdcorejs-react/modules/icon/sd-icon.md#contract), [saved views](../../projects/sdcorejs-react/components/view-tabs/sd-view-tabs.md#contract) and the [ID inspector](../../projects/sdcorejs-react/components/autoid-inspector/sd-autoid-inspector.md#contract) list the rest.

## Tabs of the router

`SdTabRouterOutlet` knows no router. The application passes the address and a function to go elsewhere. The guide has a recipe for React Router, which has not run with a real router yet. A page in the background keeps its own address and query, while the Angular router tells every page the query of the open one. A page with unsaved changes is asked about before its tab closes. See the [guide](../../projects/sdcorejs-react/components/tab-router/sd-tab-router.md#contract).

## Layout

[SdLayout](../../projects/sdcorejs-react/modules/layout/sd-layout.md) takes the page as its children, and gets its router from `SdNavigationProvider`. The sidebars, the account menu and the context switcher are not exported.

In every version:

- The page scrolls inside the layout, and the print shows the page alone. In Angular the window scrolls, except in version 1.
- Pins and recent pages stay when the menu shrinks. Angular deletes those of missing entries, also while the permissions are still loading.
- The logo link has the name of the application. A press outside or Escape closes a panel, without a "Close menu" button. Escape returns the focus to the button that opened it. Every search has a button to clear it.
- A group without an id, a title or an icon keeps the same id at each visit. Angular makes a new one.
- When two entries have one id, the first one counts everywhere. Angular takes the last one for the bar of version 2.
- A panel follows its button in the order of Tab.

By version:

| Version | React | Angular |
| --- | --- | --- |
| 1 | Says which module is open to a screen reader. On a phone the card of the open page is open, and every level can be reached. | A phone shows two levels. |
| 1 | On a page outside the menu a phone shows the name of the application. | It shows the last module. |
| 2 | With `hover-lock` a preview closes when the pointer goes from the rail straight to the page. | It stays open. |
| 3 | The rail marks the open page and its group. The results of a search take the place of pins and recent pages. | It marks nothing, and shows the results below them. |
| 4 | The bar of a phone shows the picture of the user. | It shows initials. |

[SdPage](../../projects/sdcorejs-react/modules/layout/sd-page.md) puts 16px between two sections. A long page without a control can be scrolled with the keyboard. [SdPageList](../../projects/sdcorejs-react/modules/layout/sd-page-list.md) takes the page of a record as `child`.

The versions 1 to 3 have other heights of rows, by up to 8 pixels. The positions in version 4 are the same.

## Builders

[SdCodeEditor](../../projects/sdcorejs-react/components/code-editor/sd-code-editor.md) loads the optional package `prismjs` and shows code without colors when it is missing. Read-only code can be scrolled with the keyboard and is read by a screen reader. A model that becomes empty always clears the editor.

[SdApiContractBuilder](../../projects/sdcorejs-react/components/api-contract-builder/sd-api-contract-builder.md):

- The type, label, description and time format of a field inside another field change that field. Angular writes them over a copy of the outer field.
- A status code that is not a number keeps its text while it is typed. Angular shows `NaN`.
- Text that is not valid JSON makes the contract invalid until the author leaves the review step. In Angular it stays invalid.
- Problems are buttons only while the contract can be edited.

[SdFormRender and SdFormBuilder](../../projects/sdcorejs-react/components/form-generic/sd-form-generic.md):

- A field that nobody typed in adds nothing to the value. Angular writes an empty text or `null` when such a field loses the focus or becomes required.
- When linear steps let the owner open a page, the owner hears nothing more. Angular first reports the old page.
- `upload()` also returns the value with the results.
- Headings are `role="heading"` with their level. The description of a page is not linked to the page for a screen reader.
- The settings of the builder show an error as text below the field.
- Entries of a page that are no elements, such as `null`, are left out when the builder writes the schema. The Angular builder fails on them.

The label of `SdRadio`, `SdCheckbox` and `SdSwitch` in view mode looks like the label of a text field. Angular draws it smaller and gray, so a form that is only read has two kinds of labels.

[SdGenericRoutes](../../projects/sdcorejs-react/modules/generic/sd-generic.md):

- `SdGenericRoutes` shows the screen for the current address. There is no list of routes for a router, and `SdGenericProvider` takes the place of `provideSdGeneric` and `provideSdGenericEntity`.
- Adapters are objects. Angular also takes classes.
- A screen without permission shows that at its own address. Angular cancels the navigation.
- The permissions are loaded when they are missing. Angular expects that another part has loaded them.
- Save uploads the files that were picked in a `file` property. Angular leaves them out.
- After a page form closes, the heading of the list gets the focus only when nothing else has it.

## Planning

In all of these a screen reader hears the same words in both versions. Angular puts the full name of an event or a card in `aria-label`. React writes it as hidden words, so the name also holds what is on screen.

[SdCalendar](../../projects/sdcorejs-react/components/calendar/sd-calendar.md) and [SdScheduler](../../projects/sdcorejs-react/components/scheduler/sd-scheduler.md):

- The name of a day in the month also reads the events that stand in it, and a row of the list also reads the content of `renderAgendaItem`.
- The title has two lines on a phone when it is too long for one. Angular cuts it.
- The rows of the scheduler reach over the whole week or month on a narrow screen.
- New resources are never reported as missing while they come in.

[SdDispatchBoard](../../projects/sdcorejs-react/components/dispatch-board/sd-dispatch-board.md):

- Dates are written in the language of the user. Angular writes the day before the month in every language.
- The focus goes to the card of a job that came back to the queue.
- Escape while placing a job does not close a dialog around the board.
- A job that was placed again after a failure is on the scheduler at once.
- `headingLevel` sets the level of the headings, as in SdKanban. Angular always uses level 3.

[SdKanban](../../projects/sdcorejs-react/components/kanban/sd-kanban.md):

- A new `items` array only counts when a card has another place. In Angular every new array replaces the cards.
- A dragged card stays pale in its old place, and a line shows the new one. In Angular the other cards make room.
- A drop on a column that does not take the card is said aloud. Angular has the words for it, but keeps the message before it.

[SdTimeline](../../projects/sdcorejs-react/components/timeline/sd-timeline.md):

- A list that loads by itself is an ordinary list. Angular gives it the role `feed`, but not the keys that belong to it.
- Numbers of a change keep up to six decimals. Angular rounds them to whole numbers, so `1.2 → 1.4` shows as `1 → 1`.

[SdOrgChart](../../projects/sdcorejs-react/components/org-chart/sd-org-chart.md) is a list inside a list. Angular gives it the role `tree` without the keys that belong to it, and names its buttons in English only. `ariaLabel` names the chart. The cards are smaller, part of the new design.

## Texts, pictures and print

[SdEditor](../../projects/sdcorejs-react/components/editor/sd-editor.md) and [SdMiniEditor](../../projects/sdcorejs-react/components/mini-editor/sd-mini-editor.md):

- An edit marks the field as dirty. In Angular the control stays pristine.
- The list of names behind a marker stands inside the editor. Angular adds it at the end of the page. A new array of feeds with every render does not close it.
- The letters behind a marker find a name without its accents: "quan" finds "Quân". Angular compares every accent, also in the answer of a function.
- `upload()` and `getContent()` before the editor has loaded answer with the value. Angular answers with an empty text.
- `upload()` answers after `onModelChange` got the text with the saved addresses. In Angular that text comes up to 100 ms after the answer.
- A failed upload is also written to the console, with the reason of the backend.
- Several pictures chosen at once stand one after the other. In Angular each of them takes the place of the one before, so only the last is left.
- The packages of the editor load with the first one on a page. When that fails, the text can be read and a button tries again.
- There is no counterpart of `sd-ckeditor-styles`, nor of the old names from CKEditor.

[SdImageEditor](../../projects/sdcorejs-react/components/image-editor/sd-image-editor.md) tells its state through `onStateChange` and `state` of the ref, in place of signals. `headingLevel` sets the level of the headings. Escape gives up a drag.

[SdPrintSheet](../../projects/sdcorejs-react/components/print-sheet/sd-print-sheet.md) writes its messages for developers as warnings. An emptied field for the copies shows the last number again when it is left.

## Pattern screens

The [pattern screens](../../projects/sdcorejs-react/modules/pattern/sd-pattern.md) have the same data, texts and rules as in Angular:

- `SdPatternProvider` and `SdPatternRoutes` take the place of `provideSdPatterns` and the routes. The address comes from `SdNavigationProvider`, so any router works.
- The title of the browser tab belongs to the application. Angular sets it with its routes.
- An order opens its drawer at once and loads inside of it. Angular loads the order first.
- A changed column in the import closes the steps after it. In Angular they can still be opened and show the old preview.
- The steps of a new partner follow from what is filled in, also after a restored draft. In Angular a company can reach the last step without its representative.
- A record that cannot be read says why in its own page and can be read again. Angular leaves for the error page of the application.
- The fields of an order line have a name for a screen reader, such as "Số lượng, dòng 1". In Angular they have none.
- A price in the import that is no number shows `--`. Angular writes `NaN`.
- "Xem source" shows the React code of the open screen, with imports from `@sdcorejs/react`.

## AI chat

[SdAiChat](../../projects/sdcorejs-react/components/ai-chat/sd-ai-chat.md):

- The texts follow the language of the application: Vietnamese, or English for every other one. In Angular they are Vietnamese until labels are given. The shortcuts in them are those of the configuration.
- The functions of the adapter also get an `AbortSignal`, and may return promises or async generators.
- On a phone the page layout has buttons for the older conversations and for a new one. In Angular the sidebar is hidden there, and nothing takes its place.
- In the dialog the list behind "@" opens below the text field. In Angular it opens above, out of the screen. Leaving the field closes it, and Enter tries again when it could not be loaded.
- Folding the panel moves the focus to the button that opens it. In Angular the focus is lost.
- The votes are buttons that stay pressed, and the menus of the composer are menus with keys.
- A proposal with a `targetRoute` that is not safe cannot be applied. An address that differs only in its query is the same page.
- A late answer of the page stays with the conversation that it belongs to. `onApply` without `complete()` is reported as a warning.

## Layout and progress

The owner of a React application navigates. [SdBreadcrumb](../../projects/sdcorejs-react/components/breadcrumb/sd-breadcrumb.md) takes addresses as text and does not read route data. [SdTabGroup](../../projects/sdcorejs-react/components/tab/sd-tab.md) and [SdStepper](../../projects/sdcorejs-react/components/stepper/sd-stepper.md) have no Material animation or ripple settings. The owner removes a closed tab and resets the form of a stepper. [SdWindow](../../projects/sdcorejs-react/components/window/sd-window.md) does not report `sdClosed` when it is unmounted and has no `editable` property, which Angular never reads. [SdAnchorItem](../../projects/sdcorejs-react/components/anchor/sd-anchor.md) uses `itemKey` in place of `key`. [SdTaskService](../../projects/sdcorejs-react/services/task/sd-task.md) publishes one snapshot per task in place of separate signals.

Messages and questions take React nodes in place of HTML. [SdConfirmService](../../projects/sdcorejs-react/services/confirm/sd-confirm.md) opens a sheet by window width in place of the device. [SdUnsavedChangesService](../../projects/sdcorejs-react/services/unsaved-changes/sd-unsaved-changes.md) has no form adapter or router guard. Compare the state in `useSdUnsavedChanges` and ask in the blocker of your router.

## Directives, pipes and interceptors

[Directives](../../projects/sdcorejs-react/directives/sd-directives.md) are components around the content, because React has no attribute directives. SdHref hands an internal address to the router of the application. SdScroll follows the pointer and the focus with CSS instead of inline styles. A tooltip takes a React node in place of a template.

[Pipes](../../projects/sdcorejs-react/pipes/sd-pipes.md) are functions. SdTimeDifferent is a component, because its text changes with the time. It uses the language of the page. Angular always writes the age in English.

[Interceptors](../../projects/sdcorejs-react/interceptors/sd-interceptors.md) see the requests of SdApiService. Angular ones see every request of HttpClient. [SdExcelService](../../projects/sdcorejs-react/services/excel/sd-excel.md) has its own import path and an optional peer dependency, so an application without Excel does not install the Excel package. [readSdTokens](../../projects/sdcorejs-react/utilities/theme/sd-theme-tokens.md) reads the tokens of the nearest provider. The React stylesheet has no color ramps from 50 to 950. It has every other color token of Angular.

The injection tokens of the API, cache and storage services and SD_NO_INTERNET_PROBE_URL have no React export. Pass the same values to SdServicesProvider or to the interceptor. SdUtilities leaves out getClientPublicIp, which Angular has deprecated.

## Older components

The last check ran the components that were ported before the plan side by side with Angular. The scenarios hold a rule for each difference.

- [SdSwitch](../../projects/sdcorejs-react/forms/switch/sd-switch.md) that is off is an answer, so a required one is valid. In Angular the form holds `null` until a person touches it.
- `SdSelect` and `SdAutocomplete` show the key of a value that is not in the list. A name that did not load says so at once, with a button to try again. ArrowDown opens a closed select, in Angular it changes the value.
- `SdAutocomplete` asks for its list when it opens, Angular when the page loads. The list has the chosen item only when it fits the typed text. The button to clear leaves the focus in the field.
- `SdTimeRange` labels both fields and gives each a button to clear. The message about a missing end waits until the focus leaves both. Letters get a message about the typed time.
- `SdTreeSelect` is a combobox with a button of its own. Its window stands under the field and counts the choices.
- [SdQueryBar](../../projects/sdcorejs-react/components/query-bar/sd-query-bar.md#differences) tells every change. Enter applies the value of a chip.
- [SdQueryBuilder](../../projects/sdcorejs-react/components/query-builder/sd-query-builder.md#differences) tells only what a person changes.
- The [PDF viewer](../../projects/sdcorejs-react/components/preview/sd-preview.md#differences-from-angular) tells a zoom once, starts a search at the page in view and shows the pages in the contents.
- A small `SdCard` can also try again after an error. A loading card hides its old number.
- `SdOperator` shows the name of the condition beside its glyph. `SdSideDrawer` reaches the edges of the window.
- `SdUtilities.allWithPaging` keeps rows that come with a total of 0. `SdUtilities.download` prefers the name in the call over the name of the file.

Faults of Angular at `085d4788d` that React does not have:

- The page stops when `option.value` of `sd-query-builder` is not written exactly as the builder writes it, for example a relative date without `dataType` or with its keys in another order.
- `sd-autocomplete` fails with `sText.toLowerCase is not a function` for a number that is not in the list. A mouse cannot press its "New item" button, which is part of a disabled choice.
- `sd-avatar` names its state twice, or reads "fiber manual record" for a state without a label.

## Found side by side

The [side-by-side run](../../scripts/parity/README.md#compare-side-by-side) showed these differences. They are intended, and the tool accepts them by name.

| Part | React | Angular |
| --- | --- | --- |
| Unsafe addresses | Shown as text, or removed from HTML | Kept as a link to `unsafe:…` |
| Sanitized HTML | The fallback text of embedded content goes with it, and so do obsolete attributes with an address | Both stay |
| SdTabGroup | The arrow keys skip a disabled tab. The owner hears the new index when an earlier tab closes. Only the selected content is mounted unless `preserveContent` is set | The arrow keys stop at a disabled tab. Every content stays mounted |
| SdStepper | A vertical stepper is a list of buttons. `goTo` tells the new index last | A vertical stepper is a tab list |
| SdSplitter | `onCollapsedChange` comes before the layout, and `onResizeEnd` is the last event of a drag. Screen readers get the limits | `collapsedChange` comes after the layout. After `resizeEnd` the layout is reported once more |
| SdSectionItem | 8 pixels more padding, part of the new design | |
| SdBreadcrumb | Its name is "Đường dẫn" in the language of the page. The "…" is a button that shows every level | "Breadcrumb" in every language. The "…" is hidden from screen readers |
| SdJobProgress, SdWindow | A rounded percentage. A hidden status reads out a new state of a job. A status names what is loading, in the language of the page | Every digit. The loading layer of a window is hidden from screen readers |
| SdModal, SdSideDrawer | A dialog without a title has a name: `ariaLabel`, or "Hộp thoại" in the language of the page | It has no name ([issue 216](https://github.com/sdcorejs/sdcorejs-angular/issues/216)) |
| SdConfirmService | The title or the question names the dialog. Each button of `withActions` has an automation id | The title is a heading. Those buttons have no id |
| SdUnsavedChangesService | A part whose `isDirty` throws counts as changed. Two calls at the same time always share one question | The error reaches the caller ([issue 213](https://github.com/sdcorejs/sdcorejs-angular/issues/213)). An own adapter can be asked twice ([issue 214](https://github.com/sdcorejs/sdcorejs-angular/issues/214)) |
| SdApiService | Requests that are equal on the wire are sent once. URL parameters and views of a buffer are sent as such | Compared before they are written. Sent as JSON |
| SdTimeline | `1.350.000,5`, with an icon between the old and the new value | `1.350.001`, with an arrow as text |
| SdCalendar | The name of a day in the month also reads its events | It counts them |
| SdDispatchBoard | `onAssigned` comes before the scheduler loads again. The focus goes to a job that came back | `assigned` comes after that load has begun. The focus stays on the old block |
| SdKanban, SdScheduler | The search field is 28 pixels high, so the columns stand 4 pixels higher. The line under the hours takes one pixel | |
| SdKanban | With a mouse the menu of a card lies over the text, which has the whole width. A card is as high as its text | The hidden button keeps its place and makes a card with one line 6 pixels higher |
| SdEditor | A paragraph in a cell of a table has no space below it | It has, so the text stands above the middle |
| SdEditor | The hint stands below the field and the number of letters at its end. A field of the toolbar says at once why it refuses a value. The name of the list of sizes holds the visible size | The hint is only for screen readers |
| SdImageEditor | The panel is a group with a name, and the list of formats is not marked as required. The toolbar has buttons of 28 pixels, which leaves 4 pixels more for the picture | |
| SdPrintSheet | While it waits, the button says that it cannot be used | It is only loading |
| SdAiChat | A proposal, each change in it and each link of a file have full names. The name of the folded panel starts with the visible letter | |
| SdExcelService | One message for every file that cannot be read | The message of the zip reader |
| SdGenericRoutes | An address without permission stays and shows a "forbidden" state. After an import only the refused rows are listed | The navigation is cancelled. Every row stays listed |
| Object functions | Null is accepted. `__proto__` is refused with an error | Null throws. `__proto__` is skipped |

## Field labels

[SdLabel](../../projects/sdcorejs-react/forms/label/sd-label.md) uses a localized, focusable information button and a bottom Ant Design tooltip, placed in the provider root so a scrolling parent cannot clip it. This keeps the helper available on focus and touch. Icon shape and vendor overlay geometry are outside the label contract. A label alone does not set required on a target input.

## Calendar dates and zones

[SdDate](../../projects/sdcorejs-react/forms/date/sd-date.md) uses the [shared calendar](../../projects/sdcorejs-react/forms/date/sd-date.md#picker-contract) and a separate inline trigger. Selecting a valid day commits it immediately. The editor keeps day digits, while the [form value](../../projects/sdcorejs-react/forms/date/sd-date.md#day-values-and-comparison-evidence) depends on the transform and provider zone. The [condition menu](../../projects/sdcorejs-react/forms/date/sd-date.md#filter-conditions) stays available while the editor is locked. The parent controls resets and the trigger takes focus on return from the panel.

[SdDateRange](../../projects/sdcorejs-react/forms/date-range/sd-date-range.md) uses the [shared calendar](../../projects/sdcorejs-react/forms/date-range/sd-date-range.md#calendar-selection). Both endpoints share one frame and the panel adds three common periods. It sends one pair per changed click. A new start clears the old end. Closing emits the current value even on Escape. [The condition menu](../../projects/sdcorejs-react/forms/date-range/sd-date-range.md#conditions-and-form-values) stays available during a no-data lock. The ref always exposes the editor dates. The group keeps a legend with two linked labels above the endpoints. The [inline trigger](../../projects/sdcorejs-react/forms/date-range/sd-date-range.md#inline-and-static-display) uses hidden named values for native form submission. The parent owns resets and group blur uses the browser focus target.

[SdDatetime](../../projects/sdcorejs-react/forms/datetime/sd-datetime.md) uses the [shared calendar](../../projects/sdcorejs-react/forms/datetime/sd-datetime.md#calendar-and-clock) with a separate confirmation action. The clock uses localized step buttons with a mouse and typed values on a touch screen. The inline trigger stays visible. React retires stale drafts on changes to the displayed source, precision or zone. [Missing local hours](../../projects/sdcorejs-react/forms/datetime/sd-datetime.md#local-clock-confirmation) follow the browser clock on confirmation. The ref exposes display text. Use the named form entry for the registered model.

## Input masks

[The mask factory](../../projects/sdcorejs-react/forms/input/sd-input.md) protects the caller's regular expression state by cloning the pattern. The resolver permits an omitted argument. Slot counts, selections and status follow the pinned Angular UTF-16 behavior. The comparison matrix checks returned values separately from React composition handling.

## Text and color fields

[SdInput](../../projects/sdcorejs-react/forms/input/sd-input.md) uses [common boolean attributes and numeric limits](../../projects/sdcorejs-react/forms/input/sd-input.md#attribute-transforms). The default autocomplete token is off. Use a standard HTML input mode. Static passwords are concealed. The [inline condition](../../projects/sdcorejs-react/forms/input/sd-input.md#conditions) stays available while locked. Both editor modes use a prefixed automation ID. The ref reports actual browser focus. Disabled and read-only owners prevent edits. A [masked display blur](../../projects/sdcorejs-react/forms/input/sd-input.md#raw-and-displayed-values) preserves the raw control state. The owner commits values and resets the model.

[SdInputColor](../../projects/sdcorejs-react/forms/input-color/sd-input-color.md) uses a [localized picker action](../../projects/sdcorejs-react/forms/input-color/sd-input-color.md#user-actions) and translated errors. An explicit name registers the color. Empty and invalid swatches have a checkerboard background. Enter alpha in the text editor because the native picker returns six-digit RGB. React reports changed values only. Browser and OS picker presentation varies.

[SdInputNumber](../../projects/sdcorejs-react/forms/input-number/sd-input-number.md) supports [numeric conditions](../../projects/sdcorejs-react/forms/input-number/sd-input-number.md#conditions) in both editor modes. React protects readonly owners, preserves the dirty flag on filter changes and marks explicit editor clears dirty. Numeric changes emit once. Parent updates stay silent and supersede unfinished [composition](../../projects/sdcorejs-react/forms/input-number/sd-input-number.md#keyboard-composition-and-refs). Native navigation and shortcuts stay available.

## Inline editors

[SdInlineText](../../projects/sdcorejs-react/forms/inline-text/sd-inline-text.md) accepts a React control snapshot in place of the Angular form subscription. It localizes its clear action, supports keyboard activation with focus restoration and ignores Enter while composing. A disabled owner locks the editor. Its native input is shared with SdInput, which keeps the suffix slot in inline mode. The inline clear action emits an empty string. The standard clear action and ref method keep null.

## Tree

[SdTree](../../projects/sdcorejs-react/components/tree/sd-tree.md#differences-from-angular-085d4788d) uses render functions for rows and for the empty state. A press on a row without `navigation` selects its item. The deprecated `selectionActionViews` and `errorMessage` are left out.

## Tree selection

[SdTreeSelect](../../projects/sdcorejs-react/forms/tree-select/sd-tree-select.md) uses a render function for node templates. The trigger uses combobox semantics with a dialog anchored under the field. Multiple values appear as chips and branches count their selected children. A parent replacement of the key set dismisses obsolete pending changes. Identical selections stay silent. Disabled tree rows and unknown keys remain separate from filtered-out labels.

### Editable chips

[SdChip](../../projects/sdcorejs-react/forms/chip/sd-chip.md) uses native activation and focuses the mounted input. The preview and default static text use original rows. The existing renderView callback receives distinct chips. A refused draft stays separate from validation of the stored array. Use form.markAllAsTouched on submission. React owns controlled writes and reset. Touch targets are larger. See the [reference checks](../../projects/sdcorejs-react/forms/chip/sd-chip.md#reference-checks).

### Multiple calendar days

[SdChipCalendar](../../projects/sdcorejs-react/forms/chip-calendar/sd-chip-calendar.md) uses a readonly combobox, separate toggle and anchored native dialog. The registered model and normalized days are [distinct](../../projects/sdcorejs-react/forms/chip-calendar/sd-chip-calendar.md#form-values-and-parent-writes). The [period button](../../projects/sdcorejs-react/forms/chip-calendar/sd-chip-calendar.md#period-navigation) follows Material paging, with the first day of the week by language and Shift as a second year shortcut. Localized day patterns have a [documented scope](../../projects/sdcorejs-react/forms/chip-calendar/sd-chip-calendar.md#formatting-and-comparison-evidence). The parent owns reset. Use form.markAllAsTouched on submission. The field focuses on mount and skips invalid imports without logging them.

### Scan input

React has no `sd-input-scan`, which was `sd-scan-input` before Angular 3.15. The component was ported and compared, then removed on 2026-12-22 on the owner's decision.

### Names

The owner settled these names on 2026-12-29, before 1.0.0.

| Angular | React |
| --- | --- |
| `onForbiden` of the permission configuration | `onForbidden` |
| `visibledColumns` of the table request | `visibleColumns` |
| `download` of the PDF preview gives `{ filename }` | `onDownload` gives `{ fileName }`, as in the video preview |
| `sdChange` of the checkbox, switch and radio group, and `model` of the checkbox, are `unknown` | `boolean` for the checkbox and switch, `SdRadioValue` for the radio group |

React leaves out what Angular keeps for older code:

| Angular | Use in React |
| --- | --- |
| `SdModalResizable` | `SdWindow` |
| `min` and `max` of `SdChip` and `SdChipCalendar` | `minCount` and `maxCount` |
| `autoCache` of `SdApiService` | `dedupe` |
| `disableBackdropClose` of `SdConfirmService` | `enableBackdropClose`, with the opposite meaning |
| `adaptLegacySdCacheCallbacks` | The callbacks of `ISdCacheConfiguration` |

`labelPlacement` and `floatLabel` are absent too. A label always stands above its field.

### Form templates and filters

The [form mapping](component-parity.md#form-template-and-picker-adapters) records the four template directives, projected input directive, calendar header and search contracts. React exposes SdSearchField with a controlled input and an end node. Its clear request leaves the query to the owner. The search field is a filter primitive with no registration. Registered editable form values use SdInput.

## Selection reads

[Select](../../projects/sdcorejs-react/forms/select/sd-select.md#remote-labels) and [autocomplete](../../projects/sdcorejs-react/forms/autocomplete/sd-autocomplete.md) accept promise loaders. The Angular SdSearch type also declares a Promise. The Angular autocomplete tests additionally exercise RxJS streams. The React loader does not subscribe to those streams. React distinguishes numeric and string keys in a Map. Unresolved keys display their raw value. A missing record is omitted from typed selected items to avoid manufacturing a domain object. Opaque checksum tokens use identity. The cache holds successful pages and records until the context changes or the control is unmounted. Failed reads have independent retries. Use stable loaders and immutable rows.

## Autocomplete input

The [autocomplete contract](../../projects/sdcorejs-react/forms/autocomplete/sd-autocomplete.md#composing-text-and-event-order) buffers IME text and cancels older searches. The Angular template delegates composition to its form input and Material. The React adapter guards candidate keystrokes before Ant handles them. Chromium exercises composition and a separate selection. Native keyboard behavior on other engines remains unverified.

## Virtual options

[SdSelect](../../projects/sdcorejs-react/forms/select/sd-select.md#virtual-navigation) combines search and the trigger in one combobox. A virtual multi-select uses a summary and an enabled-row bulk action. The closed single trigger steps through local source order. [SdAutocomplete](../../projects/sdcorejs-react/forms/autocomplete/sd-autocomplete.md#virtual-results) wraps on vertical arrows. Both use an SD listbox in Ant's popup slot and a fixed row height. Custom content must fit within the chosen height. Filtering still processes the data array.

## Inline selection

[Inline editing](../../projects/sdcorejs-react/forms/select/sd-select.md#inline-editing) uses separate native buttons for opening and clearing beside the committed text. Links stay outside the trigger. While the popup is open, a visually separate query reflects keyboard input. Both controls default to a 200 px minimum inline panel width. The Ant autocomplete adapter prevents an implicit suggestion choice on Tab while preserving keyboard retry. Cross-engine focus, native IME and assistive technology remain open.

## Checkbox

[SdCheckbox](../../projects/sdcorejs-react/forms/checkbox/sd-checkbox.md#reference-checks) derives QA attributes from current values, including silent parent writes. The Angular event snapshot can retain older attributes until the next control event. The React registration snapshot and stable id replace the Angular control and UUID. Data attributes are on the native input. Ant supplies the check mark and focus indicator. The label is the full hit area and retains the larger of its size and the coarse-pointer minimum.

## Radio groups

[SdRadio](../../projects/sdcorejs-react/forms/radio/sd-radio.md) reads [the selected label](../../projects/sdcorejs-react/forms/radio/sd-radio.md#selection-comparison) on each render. The v19 computed label may stay stale after a choice with a stable list. React refreshes it immediately. Native radios keep exact key types through the controlled model and callbacks. String lookup still resolves the first matching item. Leaving the group marks it touched. Unsupported links render as text.

## Shared form models

The [React form helpers](../../projects/sdcorejs-react/forms/models/sd-form-control.md#shared-form-models) use values and typed callbacks. A snapshot describes one render or registry read. Read again for the new state after React commits. Repeated cleanup is safe, including duplicate owners that share the same reader. Use the field's raw invalid flag for submission and the snapshot for error visibility. A direct custom validator can reject. The hook converts rejections to a localized message. Selection keys retain the React boolean extension and both public type import paths.

`SdFormControl` is a type with interaction methods. The parent owns values. The Angular constructor, RxJS subjects and Material providers do not ship in React. [Temporal transforms](../../projects/sdcorejs-react/forms/models/sd-form-control.md#temporal-and-registration-checks) only accept declared strategy keys. JavaScript callers receive null for unknown names, including inherited methods. Native Date parsing retains the reference behavior for calendar overflow.
