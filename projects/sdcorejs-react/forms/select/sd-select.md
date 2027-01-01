# SdSelect

## Source contract

Compared with Angular `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144` in `versions/v19/projects/sdcorejs-angular/forms/select`. See `src/select.component.ts`, template, label-sync, read-state and virtual-scroll specs, and `forms/models`. Status is partial.

| Angular input or behavior | React mapping | Check |
| --- | --- | --- |
| `sd-select`, `valueModel` as `model` | `SdSelect<T extends object \| string \| number>` with controlled `model` | Silent external writes, 0 and false stay selected |
| `valueField`, `displayField`, `disabledField` default empty | Typed nested paths, primitive fallback, Ant options with private keys | Search by value or display ignoring accents |
| `multiple`, `showSelectAll` default false, `limit` 50 | Selected values retained beside one unselected page, bulk selection over enabled local matches. The chosen values stand first. In a list of at most `limit` items a single choice keeps its place | Preserve selections outside the search |
| Change timing | `onModelChange` on edit, then `onSdChange` and `onSelection` once on changed close | Clear immediately emits null or [] and empty selection |
| `clearable` true, required, disabled, viewed, form | Registered control, hint replaced by linked error, static view or inline edit trigger | No editing disabled, no required clear |
| Lazy `SdSearch`, `cacheChecksum` | Independent VALUE and SEARCH reads with 500 ms search debounce, success cache and retry | Discard stale responses, preserve model on errors |
| `virtualScroll` false, `itemSize` 36 | Six visible rows plus a buffer, uncapped results | Test boundaries, disabled choices and offscreen labels |

```tsx
import { SdSelect, type SdSelectValue } from '@sdcorejs/react/forms/select';
import { useState } from 'react';

function Cities() {
  const [city, setCity] = useState<SdSelectValue>(0);
  return <SdSelect label="City" items={[{ id: 0, info: { name: 'Hà Nội' } }]}
    valueField="id" displayField="info.name" model={city} onModelChange={setCity} />;
}
```

Pass a stable loader for remote data. Replace it or change `cacheChecksum` to invalidate successful reads. A rejected read can be retried with `ref.current?.retryRead()`. The caller still owns the value on form reset.

## A value without a label

With a `valueField` and another `displayField`, the value is often an internal id. The field does not show it when it has no label:

| State | Text |
| --- | --- |
| The items are not there yet, or the label is being read | `…` |
| No item has the value | "Không tìm thấy" |
| The read of the label failed | "Chưa tải được tên", with the retry of the field |

The model keeps the value, and no change is reported. The two texts are `core.form.select.not-found` and `core.form.select.label-unavailable`. Without a `displayField`, or when both fields are the same, the value itself is the text.

## Remote labels

With a `valueField`, both successful reads can supply labels. A matching search response refreshes selected items even when the lookup by key is empty or failed. Closing the popup or replaying a cached page preserves the latest accepted records. Updating a label never emits a model edit. Reordered and repeated values follow the controlled model. Numeric 0 and string "0" identify separate records.

The per-control cache holds pages and item references for the current loader, field paths and checksum. Changing one of those inputs starts a new scope. Supported checksum objects compare by canonical content through `@sdcorejs/utils`. Opaque tokens compare by identity. Supply immutable rows and a stable loader. Advance the checksum when changing the tenant or refreshing a dataset. The cache is unbounded within a scope.

The two read channels expose frozen status snapshots. A failed VALUE takes precedence over SEARCH. Each error has its own retry. Calling a saved retry after success or source replacement has no effect. A new failure exposes a new retry. Loader promises may finish after invalidation. Late rows do not update the active control. See [read tests](src/search.spec.tsx) and the warehouse lookup at `/#select`.

## Retry from the keyboard

In an open list a failed read adds a retry button before other commands. Press Tab in the field, then Enter to issue the failed request once and return focus to the editor. The popup stays open with the original query and value. Escape or Shift + Tab from the retry button dismisses the popup and restores field focus. A failed label lookup can also be retried beside the closed field. When another read is pending the loading state takes precedence.

Use a real button or link when supplying `renderDataState`. Call its retry argument to run the current request. The default UI never displays the raw exception. Use `onReadStateChange` for application diagnostics. The [tests](src/selection-retry.spec.tsx) cover both channels, selection modes, form submission, focus and cleanup. At `/#select` choose “Giả lập lỗi tìm kho” to try a failed search.

## Filter conditions

Pass a list of `operators`, the controlled `operator` and `onOperatorChange`. A single choice is synchronized once without a menu. Multiple choices show a trigger before the field. Alt + Down opens that menu. The [operator example](../../../../showcase/src/operator.tsx) uses a delivery zone with key zero.

Selecting `NULL` or `NOT_NULL` reports the condition first. If the field has a value it then reports `onModelChange`, `onSdChange` and `onSelection` once, even when required. Single selection clears to null and multiple selection clears to an empty array. Zero and false are values. Other conditions keep the selection and focus the editor. A normal clear leaves the condition unchanged.

A condition that takes no data excludes the value from form submission and validation. Its trigger stays available in inline mode. An explicit disabled or readonly setting prevents changes to the condition. Parent writes do not emit a clear. See the [selection tests](src/select.operator.spec.tsx).

## Footer actions

`renderFooter` runs for the open list. Render one or more `SdSelectFooterAction` elements in the required order. The context contains the original `searchText`, current `filteredItems` including pinned selections and resolved `selectedItems`.

```tsx
import { SdSelect, SdSelectFooterAction } from '@sdcorejs/react/forms/select';

export function CitySearch({ cities, add }: { cities: string[], add: (name: string) => void }) {
  return <SdSelect label="City" items={cities} renderFooter={context =>
    <SdSelectFooterAction context={context} when="empty">
      {({ searchText }) =>
        <button type="button" onClick={() => add(searchText)}>Add {searchText}</button>}
    </SdSelectFooterAction>
  } />;
}
```

The default is `always`. Use `empty` for nonblank text without any displayed rows or `has-result` for one or more rows. A function may return a boolean or a promise of a boolean. Keep predicate references stable, replace changed rows immutably and re-create the predicate when its external dependencies change. Stale or rejected results cannot expose a hidden action. Server rendering can evaluate preset strings. Functions run after mount. Authorization must still be enforced by the application.

When the panel is open, Tab moves to the first available button or link. Shift + Tab from that action focuses the field. Escape closes the panel and returns focus. Selecting an action alone does not edit the model. Try the warehouse example at `/#select` for an asynchronous predicate.

## Differences

Angular signals become updated arrays. Ant owns the popup placement and the trigger. A render callback receives footer context in place of projected Angular directives. The keyboard paths and remaining differences are described below. Boolean is a single-select value. Missing records retain their raw label and are omitted from the typed selected item list.

## Virtual navigation

Compared at `4aa403a16790db3d544f3b005d49a7f01788a25b` using `select.component.ts`, `select.virtual-scroll.spec.ts` and `select.virtual-label-sync.spec.ts`. The virtual popup uses a six-row fixed-height listbox. Use `itemSize` in pixels (default 36) and fit each custom option into one row.

| Action | Reference and React behavior |
| --- | --- |
| Single local field, popup closed | Arrow, Home, End and page keys step past disabled choices. Left and Right follow the writing direction. Typing a prefix within 200 ms matches a folded label. Only the model callback runs. |
| Popup open | Home and End jump to the boundaries. Page Up and Page Down move ten rows. Up and Down move one row without wrapping. Disabled rows are announced and cannot be committed. |
| Single selection | Enter or a click selects and closes. Escape closes without committing a highlighted row. Closing marks the field touched. |
| Multiple selection | Toggle with Enter or Shift and an arrow. Ctrl+A with an empty query selects or clears all available enabled rows. Keep unknown and disabled selections. Emit the change and selection callbacks once for a net change on close. |
| Multiple selection, Tab | Close and go to the next or previous field. The highlighted row is not chosen. |
| Offscreen labels | Accepted SEARCH records can supply labels for missing or failed VALUE lookups. Scrolling and closing preserve the ordered labels, read status and model. |

The React combobox combines the trigger and search input. While the popup is open, typing in a searchable control filters the results and activates the first matching enabled choice. Ctrl+A in a nonempty query belongs to text editing. A short list without search offers prefix navigation and Space to choose. When closed, single local navigation follows the source order, independent of popup pinning. Virtual multiple selection uses a single summary. Provide `renderSelected` to shorten it for large selections.

The [virtual tests](src/select.virtual.spec.tsx) include 10,000 local rows, 3,000 preselected values, a retained unknown key, four combinations of remote failure and selection mode, and RTL movement. The [showcase](../../../../showcase/src/editors.tsx) at `/#select` has two 10,000-product fields. Exercise the [browser checks](../../../../e2e/showcase.spec.ts) with `npm run test:e2e -- -g virtual`.

## Inline editing

Angular v19 uses the `sd-view` text and a mounted editor in both `select.component.html` and `autocomplete.component.html`. The reference tests exercise the trigger, template, pointer targets, disabled state and clear affordance. In React use `viewed="inline"` for an editable text value and `viewed` for a static value.

| State | React interaction |
| --- | --- |
| Closed | Show the label and committed text. A native edit button opens the list with a click, Enter or Space. Keep the editor mounted and out of the tab sequence. |
| Open | Keep the text visible. Focus the combobox and show the typed query separately. Allow pointer selection in the popup. Default inline minimum width is 200 px. |
| Escape or selection | Return focus to the edit button when the editor still owns it. External focus changes remain intact. |
| Optional value | A separate localized clear button empties the field without opening the list. Required, empty and `clearable={false}` suppress it. |
| Disabled or readonly | Display static content. A filter condition that locks the value retains its own unlock control. |
| Custom view or link | `renderView` receives model, resolved text and ordered selected rows. A custom view takes precedence over a safe `hyperlink`. Keep links separate from the edit button. |

Try “Chỉnh sửa tại chỗ” on `/#select`. The [shared tests](src/selection-inline.spec.tsx) cover both controls, remote labels and custom links. The keyboard can reach the edit button, explicit clear and links independently. The visible text remains available while the input anchors the popup.

## Form state and validation

The v19 contract comes from `normalizedValue`, the form sync effect, `onOpenedChange` and `selectedItems$` in `select.component.ts`, plus `forms/models/src/form-control-state.ts` and `sd-custom-validator.model.ts`. Compare the [form tests](src/selection-state.spec.tsx) for both selection controls.

| Case | Expected public behavior |
| --- | --- |
| Single value | Keep 0 and false in the form. The v19 validator receives 0 unchanged and false as null. |
| Multiple, one string or numeric key | Normalize the form value and validator input to an array. Keep the parent's original key for remote VALUE. Emit no write during normalization. Use arrays for multiple selection. Boolean options are single-select only. |
| Missing required selection | Null, undefined, the empty string and an empty array fail required. Synchronous errors take precedence over the custom validator. |
| User edits | Mark dirty. Close marks the select touched. Defer the two selection callbacks to a net edit. A parent replacement supersedes a pending edit silently. |
| Validation | Expose pending while validation runs. Show a linked error on touch. Keep hidden errors accessible. Only the latest verdict applies. Recheck external rules with `reValidate()`. |
| Reset or disable | Reset clears interaction flags while the caller owns the value. Disabled fields skip validation and submission. |

The selection element exposes `data-empty`, `data-value` and `data-invalid` for its form state. A dirty invalid field may report `data-invalid="true"` before its first blur. The linked message and `aria-invalid` wait for touch.

Try “Kiểm tra tuyến giao hàng” on `/#select`. Check the initial form value, clear the choices, choose Huế to trigger a route error and reset the field. The [same example](../../../../showcase/src/editors.tsx) on `/#autocomplete` registers one scalar key.

## Source review

Compared property by property with Angular `4aa403a16790db3d544f3b005d49a7f01788a25b` on 2026-12-17. Boolean properties accept an empty string and text such as `"false"`, like an HTML attribute. `renderLabel` replaces the Angular label template. The select-all row has its own automation id. Combined search, the summary of several values and the footer layout still need a full comparison.

The [attribute contract tests](../models/src/field-contract.spec.tsx) cover these points. The control has not been run side by side with Angular at this revision.
