# SdTabGroup

Switch between views of the same level. Declare each tab with `SdTab` as a direct child.

```tsx
import { SdTab, SdTabGroup } from '@sdcorejs/react/components/tab';

<SdTabGroup autoId="order" syncQueryParams aria-label="Order">
  <SdTab label="General" icon="description">…</SdTab>
  <SdTab label="History" badge={3} ariaLabel="History, 3 changes">…</SdTab>
</SdTabGroup>;
```

`SdTabGroup` reads the properties of its children, so a tab must be a direct child, a fragment or an item of a list. Give tabs in a changing list a `key`. A tab without content has no panel, for example under the header of a page whose content follows the tab.

Only the selected body is mounted. Set `preserveContent` to keep visited bodies and their drafts. Set `eager` to mount every body at once, so that a form over several tabs can check all its fields.

The same tab stays selected when a tab before it comes or goes. Set `exactIndex` when `selectedIndex` always counts the tabs as they are now.

## Closing a tab

`closable` adds a close button, and Delete does the same on the focused tab. `beforeClose` can return false to keep the tab. The group does not remove a tab. Remove it from your list in `onTabClosed`. The selected tab stays selected when one before it goes, and `onSelectedIndexChange` reports its new place. When the closed tab had the focus, the focus moves to the tab that is left.

## Links

With `syncQueryParams` the selected tab is written to `tab-<autoId>` in the address. Opening or reloading that link selects the tab. The current history entry is replaced, so Back still leaves the page. To let the router of the application own the address, use [`SdNavigationProvider`](../table/sd-table.md#state-in-the-address).

## Keyboard

Arrow keys move the focus and follow the reading direction. Home and End go to the ends. Enter or Space selects.

## Contract

Source [Angular v19 tab](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/tab).

| Angular | React |
| --- | --- |
| `[(selectedIndex)]` | `selectedIndex` and `onSelectedIndexChange`. Omit `selectedIndex` to let the group keep it. |
| `variant`, `color`, `headerPosition`, `headerClass`, `headerStyle`, `bodyClass`, `bodyStyle`, `alignTabs`, `stretchTabs`, `preserveContent`, `autoId`, `syncQueryParams` | Same names. |
| `(tabClosed)` | `onTabClosed({ index, tab })` |
| `selectTab(index)` | Same method on the ref. |
| `SdTab` with `label`, `icon`, `badge`, `badgeColor`, `ariaLabel`, `disabled`, `closable`, `beforeClose` | Same names. |
| `(close)`, `(closeError)` | `onClose`, `onCloseError` |
| – | `eager` and `exactIndex` |
| `animationDuration`, `disableRipple`, `dynamicHeight`, `realignInkBar()` | Not ported. They configure Angular Material. |

## Status

Partial. The Material animation, ripple and height settings are missing. The [component tests](src/tab.component.spec.tsx) and the [browser checks](../../../../e2e/structure.spec.ts) cover the behavior. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#found-side-by-side). Firefox, Safari, phones and screen readers have not been tested.
