# SdAutocomplete

## Source contract

Compared with Angular `4aa403a16790db3d544f3b005d49a7f01788a25b`, `versions/v19/projects/sdcorejs-angular/forms/autocomplete/src/autocomplete.component.ts`, its template and component, read-state and virtual-scroll specs. Status is partial.

| Angular behavior | React mapping | Check |
| --- | --- | --- |
| `sd-autocomplete`, `model` alias | `SdAutocomplete<T>`, string or number plus null, omitted when pristine | Only selection commits, discard uncommitted search on blur |
| `items`, nested fields, disabled field | Local array or stable `SdSearch<T>`, Ant AutoComplete | Case-insensitive local filtering, selected label distinct from key |
| `limit` 100, `virtualScroll` false, `itemSize` 36 | Cap local search unless virtual | Disabled options remain visible |
| Select and clear | `onModelChange`, `onSdChange`, `onSelection` in order | Clear emits null, [null], no selected items |
| `clearable` true, `addable` false, viewed, disabled | Clear for optional values, add action needs `onAdd`, registered form | Zero remains valid, reset is silent |
| VALUE and SEARCH reads | Cancellable result acceptance, 500 ms debounce, retry and cache | Search failure leaves the value intact |

```tsx
import { SdAutocomplete } from '@sdcorejs/react/forms/autocomplete';
import { useState } from 'react';

function Airport() {
  const [code, setCode] = useState<string | number | null>(null);
  return <SdAutocomplete label="Airport" items={[{ code: 'HAN', name: 'Hanoi' }]}
    valueField="code" displayField="name" model={code} onModelChange={setCode} />;
}
```

The list loads when the field opens. A value that is not in it shows its key. Ant manages focus and popup placement. SD renders virtual rows in the popup slot. Search is internal until an option is chosen. The retry action sits inside the open popup or beside the closed field. The add action stays beside the editor. Angular projection and exact Material key handling remain partial. Replace the loader or change `cacheChecksum` when the source changes.

## Labels from asynchronous search

Choosing an option retains its label across blur. With a `valueField`, a known record can satisfy a subsequent VALUE read locally. The [shared selection source](../select/sd-select.md#remote-labels) describes cache scope, checksum comparison, stale responses and retry. The [read tests](../select/src/search.spec.tsx) cover races in both controls. Try the warehouse at `/#autocomplete` to see a search result whose direct key lookup would be empty.

When the search fails, Tab focuses the retry button. Enter repeats the same query and focuses the input without submitting its form. The warehouse example at `/#autocomplete` can simulate the next failed search. See the [shared retry behavior](../select/sd-select.md#retry-from-the-keyboard).

## Composing text and event order

At Angular `4aa403a16790db3d544f3b005d49a7f01788a25b` the template binds the native input to `inputControl`. The search subscription uses that control, while `formControl.valueChanges`, `onSelect`, `clear` and `onBlur` govern the selected model. There is no explicit IME policy in the Angular component. The React adapter uses the following input rules.

| Action | Query and popup | Model and events |
| --- | --- | --- |
| Start or update a composition | Keep the visible draft. Suspend SEARCH and ignore stale results. Keep VALUE independent. | No edit. Let the input method handle candidate keys. |
| Finish a composition | Filter on the complete text. Start the 500 ms remote delay once. | Wait for a separate option choice. |
| Blur, disable or replace the model during composition | Discard the draft and restore the current label. | A late composition end cannot commit an edit. |
| Choose a new key or clear an optional value | Close the popup and reset search. | Mark dirty, call model, change and selection handlers once, in that order. Repeating the current choice is silent. |

## Virtual results

The v19 `autocomplete.virtual-scroll.spec.ts` covers 10,000 options, an initial position before the first row, wrapping arrows, Enter and the default 100-result limit. The adapter keeps the search input and popup in Ant Design. A fixed-height listbox owns the active option and renders at most six visible rows plus a small buffer on each side. The input refers to a mounted option only. The selected label comes from the data source independently of the scroll position.

With `virtualScroll` enabled, supply a fixed row height with `itemSize` (36 pixels by default). Keep custom row content within that height. Arrow keys wrap, including through disabled rows. Enter on a disabled row leaves the panel open. A new query resets navigation. Try the 10,000-product example at `/#autocomplete`.

The [virtual tests](src/autocomplete.virtual.spec.tsx) exercise lazy item rendering, 40 px rows and pointer selection. The [composition tests](src/autocomplete.composition.spec.tsx) cover draft cancellation and event order. The [browser tests](../../../../e2e/showcase.spec.ts) exercise both modes at desktop and mobile widths.

## Inline editing

Use `viewed="inline"` to show a committed value and a keyboard-accessible edit button. Opening it keeps the label visible as you type. Enter chooses a suggestion. Escape closes and returns focus to the button. Tab moves to retry after a failed read, otherwise Tab leaves without choosing the highlighted result. The separate clear button is available for optional values, including zero. Disabled and readonly values are static. Supply `renderView` to customize the value or a safe `hyperlink` to link it.

The [inline guide](../select/sd-select.md#inline-editing) and [tests](../select/src/selection-inline.spec.tsx) cover the shared behavior. See “Chỉnh sửa tại chỗ” on `/#autocomplete`.

## Form state and validation

The v19 `inputControl` owns text while `formControl` owns validation. Only a committed selection or a clear changes the registered value. Zero is a valid key. Clearing it sends null to the validator. A blur marks the control touched. Rechecking an external rule updates the error without editing the selection. See the [shared form contract](../select/sd-select.md#form-state-and-validation) and [state tests](../select/src/selection-state.spec.tsx).

## Source review

Compared property by property with Angular `4aa403a16790db3d544f3b005d49a7f01788a25b` on 2026-12-17. Boolean properties accept an empty string and text such as `"false"`, like an HTML attribute. `renderLabel` replaces the Angular label template. The full input and template behavior still needs a comparison.

The [attribute contract tests](../models/src/field-contract.spec.tsx) cover these points. The control has not been run side by side with Angular at this revision.
