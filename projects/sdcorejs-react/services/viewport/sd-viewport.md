# SdViewportService

Read the window size and breakpoint in one place.

```tsx
import { useSdViewport } from '@sdcorejs/react/services';

function Orders() {
  const { isMobile } = useSdViewport();
  return isMobile ? <OrderCards /> : <OrderTable />;
}
```

Use it to render something different. To change only sizes or spacing, use a CSS media query.

The default breakpoints start at 0, 768 and 1024 pixels for `mobile`, `tablet` and `desktop`. Change them in the provider:

```ts
const configuration = { viewport: { breakpoints: { mobile: 0, tablet: 600, desktop: 1200 } } };
```

Values that do not increase fall back to the defaults. SD components keep their own breakpoint of 768 pixels.

The server and the first render in the browser report a desktop, so hydration matches. The real size follows at once.

## Contract

Source [Angular v19 services/viewport](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/services/viewport).

| Angular | React |
| --- | --- |
| `width`, `height`, `currentBreakpoint`, `isMobile`, `isTablet` and `isDesktop` signals | Fields of one snapshot. Read it with `useSdViewport`, or with `value` and `subscribe` on the service. |
| `breakpoints`, `sdNormalizeViewportBreakpoints`, `SD_VIEWPORT_DEFAULT_BREAKPOINTS` | Same names. |
| `SD_VIEWPORT`, `SD_VIEWPORT_BREAKPOINTS` | `viewport` and `breakpoints` in the `viewport` section of the provider configuration. |
| Listens from creation to teardown | Listens while something is subscribed. |

## Status

Verified at `4aa403a1`. The [service tests](viewport.service.spec.tsx) cover breakpoints, resizing, server rendering and cleanup. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#found-side-by-side).
