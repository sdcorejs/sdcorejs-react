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

Ant manages focus, popup and virtual rows. Search is internal until an option is chosen. Retry and add use accessible actions next to the field. Angular projection and exact Material key handling remain partial. Replace the loader or change `cacheChecksum` when the source changes.
