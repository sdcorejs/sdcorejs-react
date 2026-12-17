# SdWindow

Open details beside the page while the page stays usable. Several windows line up from the edge in the order they opened.

```tsx
import { SdWindow, type SdWindowRef } from '@sdcorejs/react/components/window';

const order = useRef<SdWindowRef>(null);

<SdButton title="Open order" onClick={() => order.current?.open()} />
<SdWindow ref={order} title="Order 1042" width="400px" beforeClose={confirmDiscard} footerRight={<SdButton title="Save" />}>
  …
</SdWindow>;
```

A window can fold to a strip at the bottom or fill the page. It does not trap the focus and has no backdrop. Use a [modal](../modal/sd-modal.md) when people must answer first.

Escape does nothing by default, because a window often holds a draft. Pass `disableEscapeClose={false}` to let it close the window that has the focus. `beforeClose` can return false to keep it open. The focus returns to the control that opened the window.

`startLoading()` covers the body and takes it out of the tab order until `stopLoading()`.

## Contract

Source [Angular v19 window](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/components/window).

| Angular | React |
| --- | --- |
| `title`, `width`, `hideClose`, `beforeClose`, `windowClass`, `ariaDescribedBy`, `disableEscapeClose`, `autoId` | Same names. |
| `open()`, `close()`, `requestClose()`, `forceClose()` and the state getters | Same names on the ref. `open` and `onOpenChange` also allow controlled use. |
| `minimize()`, `restore()`, `toggleFullscreen()`, `startLoading()`, `stopLoading()`, `toggleEditable()` | Same methods on the ref. |
| `(sdClosed)`, `(sdCloseError)`, `(editingChanged)` | `onSdClosed`, `onSdCloseError`, `onEditingChanged` |
| Header and footer slots | `headerLeft`, `headerRight`, `footerLeft`, `footerRight` |
| `editable` | Not ported. The Angular input is declared but never read. |
| `sdClosed` when the component is destroyed | Not sent. An unmount in React is a decision of the owner. |

## Status

Partial. `editable` is missing. The [component tests](src/window.component.spec.tsx) and the [browser checks](../../../../e2e/structure.spec.ts) cover the behavior. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#found-side-by-side). Firefox, Safari, phones and screen readers have not been tested.
