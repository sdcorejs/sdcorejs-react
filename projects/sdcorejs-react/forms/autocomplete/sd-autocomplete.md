# SdAutocomplete

## Source contract

Compared with Angular `81176b46ae4ce4642163adc8b62b9a67483c4be8`, `versions/v19/projects/sdcorejs-angular/forms/autocomplete/src/autocomplete.component.ts`, its template and component, read-state and virtual-scroll specs. Status is partial.

| Angular behavior | React mapping | Check |
| --- | --- | --- |
| `sd-autocomplete`, `model` alias | `SdAutocomplete<T>`, string or number plus null, omitted when pristine | Only selection commits, discard uncommitted search on blur |
| `items`, nested fields, disabled field | Local array or stable `SdSearch<T>`, Ant AutoComplete | Case-insensitive local filtering, selected label distinct from key |
| `limit` 100, `virtualScroll` false, `itemSize` 36 | Cap local search unless virtual | Disabled options remain visible |
| Select and clear | `onModelChange`, `onSdChange`, `onSdSelection` in order | Clear emits null, [null], no selected items |
| `clearable` true, `addable` false, viewed, disabled | Clear for optional values, add action needs `onSdAdd`, registered form | Zero remains valid, reset is silent |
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

Ant manages focus, popup and virtual rows. Search is internal until an option is chosen. The retry action sits inside the open popup or beside the closed field. The add action stays beside the editor. Angular projection and exact Material key handling remain partial. Replace the loader or change `cacheChecksum` when the source changes.

## Labels from asynchronous search

Choosing an option retains its label across blur. With a `valueField`, a known record can satisfy a subsequent VALUE read locally. The [shared selection source](../select/sd-select.md#remote-labels) describes cache scope, checksum comparison, stale responses and retry. The [read tests](../select/src/search.spec.tsx) cover races in both controls. Try the warehouse at `/#autocomplete` to see a search result whose direct key lookup would be empty.

When the search fails, Tab focuses the retry button. Enter repeats the same query and focuses the input without submitting its form. The warehouse example at `/#autocomplete` can simulate the next failed search. See the [shared retry behavior](../select/sd-select.md#retry-from-the-keyboard).
