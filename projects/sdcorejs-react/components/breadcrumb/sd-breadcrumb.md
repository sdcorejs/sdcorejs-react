# SdBreadcrumb

Show where the page sits and link back to the levels above it.

```tsx
import { SdBreadcrumb } from '@sdcorejs/react/components/breadcrumb';

<SdBreadcrumb
  ariaLabel="Breadcrumb"
  items={[
    { label: 'Home', url: '/', icon: 'home' },
    { label: () => loadBranchName(id), url: '/branches/' + id },
    { label: 'Order 1042' },
  ]}
  onItemActivate={(item, event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || !item.url) return;
    event.preventDefault();
    navigate(item.url);
  }}
/>;
```

Without `event.preventDefault()` the link loads its address. The handler also receives clicks with Ctrl, Cmd or Shift. Check them in `event` first when a router takes over, so people can still open a new tab.

A label can be text, a promise, a subscribable or a function that returns one of them. An item appears when its label is ready. A failed label leaves its item out. Keep the `items` array stable between renders so async labels are not requested again.

A trail longer than `maxItems` keeps the first item and the last ones, with a button "…" between them. A press shows every level. On a narrow screen the trail goes on in a second line, and only a long name is cut. The name of the list for a screen reader is "Đường dẫn" in the language of the page, until you set `aria-label`.

## Contract

Source [Angular v19 breadcrumb](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/components/breadcrumb).

| Angular | React |
| --- | --- |
| `items`, `maxItems`, `ariaLabel`, `separator` | Same names. `separator` also accepts a React node. |
| `(sdItemActivate)` | `onItemActivate(item, event)`. The event lets the owner stop the page load. |
| Item template with the resolved item | `renderItem(item)` |
| Router navigation and command arrays in `url` | Not ported. React has no built-in router, so `url` is a string and the owner navigates. |
| Items read from route data | Not ported. Build `items` from your router. |

## Status

Partial. Items from route data and command arrays are missing. The [component tests](src/breadcrumb.component.spec.tsx) and the [browser checks](../../../../e2e/structure.spec.ts) cover the behavior. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#found-side-by-side). Firefox, Safari, phones and screen readers have not been tested.
