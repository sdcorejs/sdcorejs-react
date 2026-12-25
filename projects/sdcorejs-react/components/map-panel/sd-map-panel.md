# SdMapPanel

A list in step with a map, for vehicles on the road, stops or branches. Your application brings the map engine through an adapter. Core brings the list, the layers, the detail card and the states around them.

```tsx
import { SdMapPanel, type SdMapPanelItem } from '@sdcorejs/react/components/map-panel';

<div style={{ height: 560 }}>
  <SdMapPanel
    ariaLabel="Vehicles"
    items={vehicles}
    adapter={mapAdapter}
    layers={layers}
    staleAfter={10 * 60_000}
    toolbar={<VehicleFilter />}
    renderDetail={({ item, close }) => <VehicleCard vehicle={item.data} onDone={close} />}
    onSelect={({ item, source }) => track(item.id, source)}
    onMapError={report}
  />
</div>;
```

Give the parent a height. The panel fills it and is at least 320 pixels high. Below a width of 900 pixels of its own, not of the window, it shows the list or the map with a switch above, and the card becomes a sheet at the bottom.

Core makes no network request and has no place for a key. If the engine needs one, it belongs to your adapter or your backend, under the rules of the provider.

## Items

| Field | Meaning |
| --- | --- |
| `id`, `title`, `subtitle` | `id` is unique. A second item with the same one is left out, with a warning. |
| `position` | `{ lat, lng }` or `null`. An item without a valid position stays in the list with "No position". |
| `layer` | One of `layers`. Without it the item always shows. |
| `color`, `label` | Color and short text of the marker and of the chip in the list. Without `label` the chip shows initials. |
| `updatedAt` | A `Date` or an ISO text. Older than `staleAfter` milliseconds, it reads "Old position · updated 18 minutes ago". |
| `data` | Your own object, for `renderItem` and `renderDetail`. |

## Adapter

```ts
import type { SdMapPanelAdapter } from '@sdcorejs/react/components/map-panel';

export const mapAdapter: SdMapPanelAdapter = {
  async mount(host, context) {
    const { MapEngine } = await import('./map-engine');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const map = new MapEngine(host, { animate: !still });
    map.onMarkerClick((id) => context.select(id));
    map.onFatalError((error) => context.reportError(error));
    const old = getComputedStyle(host).getPropertyValue('--sd-map-panel-marker-stale');
    return {
      setItems: (markers) =>
        map.setMarkers(
          markers.map((marker) => ({
            id: marker.id,
            at: marker.position,
            text: marker.label ?? marker.title,
            color: marker.stale ? old : marker.color,
          })),
        ),
      highlight: (id) => map.highlight(id),
      focus: (id) => map.panTo(id),
      fitBounds: (ids) => map.fit(ids),
      resize: () => map.invalidateSize(),
      destroy: () => map.remove(),
    };
  },
};
```

Pass it as `adapter`, or once for the whole application with `<SD_MAP_PANEL_ADAPTER value={mapAdapter}>`. Keep the object stable: another one removes the map and mounts a new one.

| The panel calls | When |
| --- | --- |
| `mount(host, context)` | The map shows for the first time. |
| `setItems(markers)` | After mounting, and when the items, the shown layers or the age of a position change. |
| `highlight(id)` | The mouse or the focus is on an item of the list. At most once in a frame. |
| `focus(id)` | The user or the page selected an item. Not for a selection on the map. |
| `fitBounds(ids)` | The round button, or `fitBounds()` of the ref. |
| `resize()` | The map has another size or shows again. |
| `destroy()` | Once, when the map goes away. |

An error from `mount`, `context.reportError` or any of these methods removes the map, shows a message with a button to try again and calls `onMapError`. The list still works.

Write the label on each marker, since color alone is not enough. Leave the focus where it is.

## Props

| Prop | Default | Meaning |
| --- | --- | --- |
| `items` | – | Keep the array stable: another one goes to the map again. |
| `selectedId`, `onSelectedIdChange` | – | Leave out `selectedId` and the panel keeps the selection. It becomes `null` when the item leaves `items`. |
| `adapter` | from `SD_MAP_PANEL_ADAPTER` | Without one the panel shows only the list. |
| `mapState` | `'auto'` | `'disabled'` never mounts the map. |
| `layers` | – | Checkboxes with the number of markers in each layer. |
| `visibleLayers`, `onVisibleLayersChange` | every layer | Ids of the shown layers. Leave it out and the panel keeps them. |
| `staleAfter` | – | Milliseconds. |
| `listWidth`, `density` | `340`, `'default'` | Width of the list in pixels. Rows of at least 56 or, with `'compact'`, 44 pixels. |
| `ariaLabel`, `autoId` | "List", – | Name of the list. `data-autoid="components-map-panel-<autoId>"`. |
| `toolbar` | – | Above the list. |
| `renderItem({ item, selected, stale, hasPosition })` | – | Takes the place of title and subtitle. No buttons and links: they belong in the card. |
| `renderDetail({ item, close })` | – | The card below its title. |
| `renderEmpty()` | – | In place of the empty list. |
| `onSelect({ item, source })` | – | `source` is `'list'` or `'map'`. |
| `onMapError(error)` | – | The map failed. |

The ref has `fitBounds()` and `retryMap()`.

## Keyboard

The list is one tab stop. The arrow keys, Home and End move in it, Enter and Space select. Escape closes the card first and then clears the selection. Closing the card gives the focus back to the list, or to the switch while only the map shows. A selection on the map is read out as "Selected …".

## Contract

Source [Angular v19 map panel](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/map-panel).

| Angular | React |
| --- | --- |
| `items`, `adapter`, `mapState`, `layers`, `staleAfter`, `listWidth`, `density`, `ariaLabel`, `autoId` | Same names. |
| `[(selectedId)]`, `[(visibleLayers)]` | `selectedId` with `onSelectedIdChange`, `visibleLayers` with `onVisibleLayersChange` |
| `(sdSelect)`, `(sdMapError)` | `onSelect`, `onMapError` |
| `sdMapPanelItemTemplate`, `sdMapPanelDetailTemplate`, `sdMapPanelEmptyTemplate`, `[sdMapPanelToolbar]` | `renderItem`, `renderDetail`, `renderEmpty`, `toolbar` |
| The token `SD_MAP_PANEL_ADAPTER` | A context of the same name. |
| `fitBounds()`, `retryMap()` | Same methods on the ref. |
| The adapter runs outside the Angular zone. | There is no zone. |

The adapter contract is the same, so an adapter that does not use Angular works in both.

The list draws all its items. For more than some hundred, filter on the backend.

## Status

The [component tests](src/map-panel.component.spec.tsx) and the [browser checks](../../../../e2e/planning.spec.ts) cover the behavior. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#planning). Firefox, Safari, phones and screen readers have not been tested.
