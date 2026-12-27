# SdView

Show one read-only value with its label. Format the value yourself and pass the result in `display`.

```tsx
import { SdView } from '@sdcorejs/react/components/view';

<SdView label="Email" display={customer.email} hyperlink={'mailto:' + customer.email} />
<SdView
  label="Status"
  display="Delivered"
  renderValue={({ display }) => <SdBadge color="success" title={String(display)} />}
/>
```

An empty value shows a placeholder. Zero and false are values and stay visible. A list is joined with commas.

## Contract

Source [Angular v19 view](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/components/view).

| Angular | React |
| --- | --- |
| `label`, `value`, `display`, `hyperlink`, `selectedItems` | Same names. |
| `labelTemplate` | `renderLabel()` |
| `valueTemplate` with `display`, `value`, `selectedItems`, `selectedItem` | `renderValue(context)` with the same fields. |

`hyperlink` accepts http, https, mailto, tel and relative addresses. Any other address shows plain text. Another site opens in a new tab, and an address of the application opens with [SdNavigationProvider](../../core/README.md#navigation).

## Status

Verified at `4aa403a1`. The [component tests](src/view.component.spec.tsx) and the [browser checks](../../../../e2e/structure.spec.ts) cover the behavior. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#found-side-by-side). Firefox, Safari, phones and screen readers have not been tested.
