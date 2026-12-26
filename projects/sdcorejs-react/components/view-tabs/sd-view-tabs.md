# SdViewTabs

Saved views above a list: "Pending (18) · Shipping (6) · Done (41)". A view is a named query. The user can save their own.

```tsx
import { SdViewTabs, type SdViewTab } from '@sdcorejs/react/components/view-tabs';

const views: SdViewTab<Order>[] = [
  { id: 'pending', label: 'Pending', scope: 'system', default: true, query: byStatus('pending') },
  { id: 'shipping', label: 'Shipping', scope: 'system', query: byStatus('shipping') },
];

const [viewId, setViewId] = useState<string | null>(null);
const [query, setQuery] = useState<SdQuery<Order> | null>(null);

<SdViewTabs
  ariaLabel="Order views"
  storeKey="orders"
  controls="orders-table"
  views={views}
  current={query}
  count={(view, signal) => api.count(view.query, signal)}
  selectedId={viewId}
  onSelectedIdChange={setViewId}
  onSdChange={(view) => setQuery(view.query)}
/>
<div id="orders-table" role="tabpanel">…</div>;
```

The tabs never filter. `onSdChange` gives the view that opened, and your code applies `view.query` to the table. It also runs once for the first view. For tabs with their own content use [SdTabGroup](../tab/sd-tab-group.md).

## Props

| Prop | Default | Meaning |
| --- | --- | --- |
| `views` | – | Views from code. They come first and cannot change. |
| `selectedId`, `onSelectedIdChange` | – | The open view. An unknown ID opens the default view. |
| `current` | – | What the list shows now. When it differs from the open view, the user can save it. |
| `counts` | – | Numbers you load yourself: `{ pending: 18, done: 'loading' }`. |
| `count` | – | Or a function that counts one view. At most three run at a time. |
| `storeKey` | – | Name of the list the views of the user belong to. Without it nobody can save. |
| `store` | this browser | Where they live. See below. |
| `shareScopes` | `[]` | Groups the user can share a new view with. |
| `maxVisible` | `6` | Tabs before the "More" menu. Tabs without room go there too. |
| `appearance`, `density` | `'underline'`, `'default'` | `'pill'` for a panel, `'compact'` for less height. |
| `controls` | – | `id` of the list, for screen readers. |
| `syncQueryParams` | `false` | Keep the open view in the address as `view-<autoId>`. Needs `autoId`. |
| `onSaved`, `onRemoved`, `onStoreError` | – | A view was saved or deleted, or the store failed. |

The ref has `refreshCounts()`, `openSaveDialog()`, `reloadViews()` and `selectedTabElementId`.

Arrow keys move along the tabs and Enter opens one. F2 renames a view of the user, Delete asks and deletes it. Deleting needs `SdServicesProvider`, which shows the question. Without it the command is missing.

## Keep views on a server

`sdLocalViewStore()` keeps the views in IndexedDB of the browser. For a server write a store, outside the component:

```ts
const store: SdViewTabStore<Order> = {
  list: (key, signal) => api.get(`/views/${key}`, { signal }),
  save: async (key, view) => {
    const response = await api.put(`/views/${key}/${view.id}`, view);
    if (response.taken) throw new SdViewTabStoreError('name-taken');
    return response.view;
  },
  remove: (key, id) => api.delete(`/views/${key}/${id}`),
};
```

`save` may return the view with another ID. The dialog shows `name-taken` beside the name. Check on the server who may share.

`sdViewsFromSavedFilters(key)` reads the saved filters of a query bar as views. `sdViewQueryEquals(a, b)` is the comparison behind `current`: order, empty filters and equal dates make no difference.

## Contract

Source [Angular v19 view tabs](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/view-tabs).

| Angular | React |
| --- | --- |
| Inputs | Same names. |
| `(sdChange)`, `[(selectedId)]` | `onSdChange`, `selectedId` with `onSelectedIdChange` |
| `(sdSaved)`, `(sdRemoved)`, `(sdStoreError)` | `onSaved`, `onRemoved`, `onStoreError` |
| `selectedTabElementId()` | A property of the ref. |

The [component tests](src/view-tabs.component.spec.tsx) and the [browser checks](../../../../e2e/access.spec.ts) cover the behavior.
