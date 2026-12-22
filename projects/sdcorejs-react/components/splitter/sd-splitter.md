# SdSplitter

Divide an area into panels that people can resize or fold. Declare each panel with `SdSplitterPanel` as a direct child. Give the parent a height.

```tsx
import { SdSplitter, SdSplitterPanel } from '@sdcorejs/react/components/splitter';

<SdSplitter storageKey="orders">
  <SdSplitterPanel panelId="list" aria-label="Orders" size={280} unit="px" minSize={200} collapsible>
    …
  </SdSplitterPanel>
  <SdSplitterPanel panelId="detail" aria-label="Order">…</SdSplitterPanel>
</SdSplitter>;
```

A panel uses pixels or a share of the free space. `minSize` and `maxSize` use the unit of the panel.

`onLayoutChange` reports a layout once, and only when it differs from the last one. A closed panel reports the size it opens with, also when a drag closed it.

`storageKey` keeps the layout in the storage of the nearest `SdServicesProvider` and throws without one. Give each panel a `panelId` so a stored layout still fits after the panels change.

## Keyboard

Focus the handle and use the arrow keys to move it by `keyboardStep` pixels. Enter or Space folds or opens the collapsible panel beside it.

## Contract

Source [Angular v19 splitter](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/splitter).

| Angular | React |
| --- | --- |
| `SdSplitterComponent`, `SdSplitterPanelComponent` | `SdSplitter`, `SdSplitterPanel` |
| `orientation`, `disabled`, `storageKey`, `snapThreshold`, `keyboardStep` | Same names. |
| `option` with the same settings in one object | Spread it: `<SdSplitter {...option}>`. |
| `(resizeEnd)`, `(collapsedChange)`, `(layoutChange)` | `onResizeEnd`, `onCollapsedChange`, `onLayoutChange` |
| `SdSplitterPanel` with `panelId`, `size`, `unit`, `minSize`, `maxSize`, `collapsible`, `resizable` | Same names. |
| `[(collapsed)]` | `collapsed` and `onCollapsedChange`. Omit `collapsed` to let the splitter keep it. |
| Layout methods | `getLayout`, `setLayout`, `resetLayout`, `collapse`, `expand`, `toggle` and `resizePanel` on the ref. |

## Status

Partial. The `option` object is missing. The [component tests](src/splitter.component.spec.tsx), the [layout tests](src/splitter-layout.spec.ts) and the [browser checks](../../../../e2e/structure.spec.ts) cover the behavior. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#found-side-by-side). Firefox, Safari, phones and screen readers have not been tested.
