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

## Differences

Angular signals become updated arrays. Ant owns the popup, typeahead and tags. A render callback receives footer context in place of projected Angular directives. The operator chip, asynchronous footer visibility predicates and exact Material virtual keyboard behavior remain open. Boolean is a single-select value. Missing records retain their raw label and are omitted from the typed selected item list.
