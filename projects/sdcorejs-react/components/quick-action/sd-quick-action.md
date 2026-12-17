# SdQuickAction

Offer commands for the rows that people selected. The bar slides in over the page or sits in the layout of its owner.

```tsx
import { SdQuickAction } from '@sdcorejs/react/components/quick-action';

<SdQuickAction
  opened={selected.length > 0}
  aria-label="Selected orders"
  message={selected.length + ' selected'}
  action={<SdButton prefixIcon="print" title="Print" onClick={print} />}
/>;
```

The bar stays mounted while it is closed. Its commands are then hidden from the keyboard and from screen readers. A change of `message` is announced. Use `contained` in a drawer or modal. The commands move below the message when the row is too narrow.

## Contract

Source [Angular v19 quick-action](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/components/quick-action).

| Angular | React |
| --- | --- |
| `opened`, `contained` | Same names. |
| `sdMessage` and `sdAction` slots | `message` and `action` |
| `ɵSdSelectionBar` | Not ported. It is a private part of the table and is reviewed with it. |

## Status

Verified at `4aa403a1`. The [component tests](src/quick-action.component.spec.tsx) and the [browser checks](../../../../e2e/structure.spec.ts) cover the behavior. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#found-side-by-side). Firefox, Safari, phones and screen readers have not been tested.
