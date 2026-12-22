# SdAnchor

Show a long page with a list of its sections. The list follows the scroll position and jumps to a section on click.

```tsx
import { SdAnchor, SdAnchorItem } from '@sdcorejs/react/components/anchor';

<SdAnchor autoId="profile" aria-label="Contents" syncQueryParams>
  <SdAnchorItem itemKey="contact" title="Contact" icon="call">…</SdAnchorItem>
  <SdAnchorItem itemKey="history" title="History">…</SdAnchorItem>
</SdAnchor>;
```

The component is the scrolling area. Give its parent a height. An `SdAnchorItem` can sit inside your own components.

With `syncQueryParams` the current section is written to `anchor-<autoId>` in the address. Set `itemKey` so a link still points to the same section after the order changes. To let the router of the application own the address, use [`SdNavigationProvider`](../table/sd-table.md#state-in-the-address).

The list hides below the tablet breakpoint. Set `hideNavOnMobile={false}` to keep it. While the list is hidden, the area itself takes the focus, so the keyboard can scroll it. A jump is instant when the system asks for reduced motion.

## Contract

Source [Angular v19 anchor](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/anchor).

| Angular | React |
| --- | --- |
| `autoId`, `sidebarWidth`, `ellipsis`, `overScroll`, `hideNav`, `hideNavOnMobile`, `color`, `syncQueryParams` | Same names. |
| `SdAnchorItem` with `title`, `icon` | Same names. |
| `key` | `itemKey`. React reserves `key`. |
| `IAnchorItem` | Not exported. The sections register themselves. |
| 200 ms delay between two clicks | Removed. Each click jumps at once. |

## Status

Verified at `085d4788`. The [component tests](src/anchor.component.spec.tsx) and the [browser checks](../../../../e2e/structure.spec.ts) cover the behavior. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#found-side-by-side). Firefox, Safari, phones and screen readers have not been tested.
