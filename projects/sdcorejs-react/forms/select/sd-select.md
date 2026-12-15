# SdSelect

## Source contract

Compared with Angular `81176b46ae4ce4642163adc8b62b9a67483c4be8` in `versions/v19/projects/sdcorejs-angular/forms/select`. See `src/select.component.ts`, template, label-sync, read-state and virtual-scroll specs, and `forms/models`. Status is partial.

| Angular input or behavior | React mapping | Check |
| --- | --- | --- |
| `sd-select`, `valueModel` as `model` | `SdSelect<T extends object \| string \| number>` with controlled `model` | Silent external writes, 0 and false stay selected |
| `valueField`, `displayField`, `disabledField` default empty | Typed nested paths, primitive fallback, Ant options with private keys | Search by value or display ignoring accents |
| `multiple`, `showSelectAll` default false, `limit` 50 | Selected values retained beside one unselected page, bulk selection over enabled local matches | Preserve selections outside the search |
| Change timing | `onModelChange` on edit, then `onSdChange` and `onSdSelection` once on changed close | Clear immediately emits null or [] and empty selection |
| `clearable` true, required, disabled, viewed, form | Registered control, hint replaced by linked error, static or borderless inline | No editing disabled, no required clear |
| Lazy `SdSearch`, `cacheChecksum` | Independent VALUE and SEARCH reads with 500 ms search debounce, success cache and retry | Discard stale responses, preserve model on errors |
| `virtualScroll` false, `itemSize` 36 | Ant virtual list with uncapped results | Keyboard, focus and virtualization delegated to Ant |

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

## Remote labels

With a `valueField`, both successful reads can supply labels. A matching search response refreshes selected items even when the lookup by key is empty or failed. Closing the popup or replaying a cached page preserves the latest accepted records. Updating a label never emits a model edit. Reordered and repeated values follow the controlled model. Numeric 0 and string "0" identify separate records.

The per-control cache holds pages and item references for the current loader, field paths and checksum. Changing one of those inputs starts a new scope. Supported checksum objects compare by canonical content through `@sdcorejs/utils`. Opaque tokens compare by identity. Supply immutable rows and a stable loader. Advance the checksum when changing the tenant or refreshing a dataset. The cache is unbounded within a scope.

The two read channels expose frozen status snapshots. A failed VALUE takes precedence over SEARCH. Each error has its own retry. Calling a saved retry after success or source replacement has no effect. A new failure exposes a new retry. Loader promises may finish after invalidation. Late rows do not update the active control. See [read tests](src/search.spec.tsx) and the warehouse lookup at `/#select`.

## Retry from the keyboard

In an open list a failed read adds a retry button before other commands. Press Tab in the field, then Enter to issue the failed request once and return focus to the editor. The popup stays open with the original query and value. Escape or Shift + Tab from the retry button dismisses the popup and restores field focus. A failed label lookup can also be retried beside the closed field. When another read is pending the loading state takes precedence.

Use a real button or link when supplying `renderDataState`. Call its retry argument to run the current request. The default UI never displays the raw exception. Use `onSdReadStateChange` for application diagnostics. The [tests](src/selection-retry.spec.tsx) cover both channels, selection modes, form submission, focus and cleanup. At `/#select` choose “Giả lập lỗi tìm kho” to try a failed search.

## Filter conditions

Pass a list of `operators`, the controlled `operator` and `onOperatorChange`. A single choice is synchronized once without a menu. Multiple choices show a trigger before the field. Alt + Down opens that menu. The [operator example](../../../../showcase/src/operator.tsx) uses a delivery zone with key zero.

Selecting `NULL` or `NOT_NULL` reports the condition first. If the field has a value it then reports `onModelChange`, `onSdChange` and `onSdSelection` once, even when required. Single selection clears to null and multiple selection clears to an empty array. Zero and false are values. Other conditions keep the selection and focus the editor. A normal clear leaves the condition unchanged.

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

Angular signals become updated arrays. Ant owns the popup, typeahead and tags. A render callback receives footer context in place of projected Angular directives. Exact virtual list keyboard behavior and inline interaction remain under review. Boolean is a single-select value. Missing records retain their raw label and are omitted from the typed selected item list.
