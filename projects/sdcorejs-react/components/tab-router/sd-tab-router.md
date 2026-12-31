# SdTabRouterOutlet

Open every page of the router in a tab of its own, as a browser does. A page keeps its state while another one is shown: its form, its scroll position and its running requests.

Use it for an application where people work on several records at once. For a few views inside one page use [SdTabGroup](../tab/sd-tab.md).

```tsx
import { SdTabRouterOutlet } from '@sdcorejs/react/components/tab-router';

<SdTabRouterOutlet url={url} navigationKey={key} state={state} onNavigate={navigate}>
  {page}
</SdTabRouterOutlet>;
```

The component knows no router. You tell it where the router is, and it asks `onNavigate` to go somewhere. It fills the height of the window. Give it another `height` with `style` below a header.

## With React Router

```tsx
import {
  UNSAFE_DataRouterStateContext as LoaderContext,
  UNSAFE_LocationContext as LocationContext,
  useLocation,
  useNavigate,
  useOutlet,
} from 'react-router';

export function Tabs() {
  const location = useLocation();
  const page = useOutlet();
  return (
    <SdTabRouterOutlet
      url={location.pathname + location.search + location.hash}
      navigationKey={location.key}
      state={location.state}
      onNavigate={useNavigate()}
    >
      {page && (
        <LocationContext value={use(LocationContext)}>
          <LoaderContext value={use(LoaderContext)}>{page}</LoaderContext>
        </LocationContext>
      )}
    </SdTabRouterOutlet>
  );
}
```

Pass the result of `useOutlet()`, not an `<Outlet />`: that one always shows the current address. The two contexts keep the address and the loader data of a page as they were when it was last open. Without them `useLocation`, `useSearchParams` and `useLoaderData` in a page in the background would follow the open tab.

React Router marks these two contexts as unsafe, because they can change in any release. This recipe has not been tested with a real router. The [tests](src/tab-router.component.spec.tsx) use a small one in memory with the same idea.

## Name a tab

A page names its own tab:

```tsx
import { useSdTab } from '@sdcorejs/react/components/tab-router';

function OrderPage({ order, isDirty }: { order: Order; isDirty: boolean }) {
  useSdTab({ name: `Đơn hàng ${order.code}`, icon: 'file-text', dirty: isDirty });
  …
}
```

Until it does, the tab shows `info` of the outlet, for example from the `handle` of the route. Without that it shows the address.

| Field | Meaning |
| --- | --- |
| `name` | Text of the tab. A cut name shows in full as a tooltip. |
| `icon`, `color` | Icon before the name. The color is `primary` by default. |
| `tooltip` | A text of your own as the tooltip |
| `dirty` | A dot in place of the close button, until the pointer is over the tab. Screen readers say "Chưa lưu". |
| `beforeClose` | See [Close a tab](#close-a-tab) |

`useSdTab` returns `tab`, `active`, `close()` and `tabs`, or null outside the tabs. So the same page also works alone. A page that reads data on a timer can stop while `active` is false.

## One tab for each path

The path makes the tab. The same path with another query or fragment stays in the same tab, and the page is not started again. Each tab remembers its last query and fragment, and opens with them.

`syncQueryParams` of tables, filters and tabs works per tab, without a [SdNavigationProvider](../../core/README.md). A page in the background changes only its own query. The address of the browser follows when its tab opens.

State of a navigation changes what happens:

```tsx
navigate('/orders/1042/edit', { state: { replaceTab: true } });
```

| State | Meaning |
| --- | --- |
| `replaceTab` | The new page takes the place of the open tab. Use it from a record to its edit page. Back and Forward do not do it again. |
| `forceReload` | Start the page again when its tab is open. Unsaved changes in it are lost without a question. |

Above 30 tabs a message warns the user.

## Close a tab

The user closes a tab with its button, the middle mouse button, Delete, or the menu of the right mouse button. The menu also closes all other tabs. The tab on the right opens next, or else the one on the left. After the last one the application goes to `/`.

A page that uses [useSdUnsavedChanges](../../services/unsaved-changes/sd-unsaved-changes.md) is asked about before it closes. For another question give `beforeClose`. Only `true` closes the tab. The page stays when it answers false, throws or rejects:

```tsx
const { close } = useSdTab({ name: 'Nhập kho', beforeClose: () => confirmStop(upload) }) ?? {};
```

From outside the pages, create the list of tabs yourself:

```tsx
import { SdTabRouterService } from '@sdcorejs/react/components/tab-router';

export const tabs = new SdTabRouterService();
// <SdTabRouterOutlet service={tabs} … />

await tabs.closeOthers();
```

| Member | Meaning |
| --- | --- |
| `tabs` | The open tabs in the order of the bar, with `value` and `subscribe` |
| `currentTab`, `currentKey` | The open tab |
| `select(tab)` | Open a tab with its last query and fragment |
| `close(tab?)` | Close this tab, or the open one. Resolves to false when the page stays. |
| `closeOthers(tab?)` | Close all but this one. Pages are asked one after the other. It stops when the tab to keep closes meanwhile. |

The tabs end with the outlet. They are not stored, so a reload of the browser opens only the current page.

## Outlet

| Prop | Meaning |
| --- | --- |
| `url` | Path, query and fragment of the router |
| `children` | Page of that address. When it is empty, no tab is open. |
| `navigationKey` | Different for every navigation. `forceReload` of the open page needs it. |
| `state` | State of the navigation. Everything but the two fields above stays yours. |
| `onNavigate` | Go to an address: `(url, { replace, state })` |
| `info` | Name and icon of the page before it speaks for itself |
| `syncBrowserTitle` | Show the open tab in the title of the browser: "● Đơn hàng 1042 – Portal". The part at the end is the title when the outlet started. |
| `disabled` | Show the page alone, without tabs |
| `service` | Your own list of tabs |
| `className`, `style` | For the outer element |

The bar hides while one page is open. When the tabs do not fit, they scroll sideways, also with the mouse wheel, and a button lists all of them. Drag a tab to move it.

Set `--sd-tab-router-nav-bg`, `--sd-tab-router-item-hover-bg`, `--sd-tab-router-item-active-bg`, `--sd-tab-router-item-text` and `--sd-tab-router-item-divider` for other colors.

## Keyboard

| Key | Meaning |
| --- | --- |
| Tab | To the open tab, then into its page |
| Left, Right, Home, End | Focus another tab |
| Enter, Space | Open the focused tab |
| Delete | Close it |
| Shift+F10, Menu | Its menu |

Only the mouse can move a tab to another place, as in Angular.

## Contract

Source [Angular v19 components/tab-router](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/tab-router).

| Angular | React |
| --- | --- |
| Listens to the Angular router | `url`, `navigationKey`, `state` and `onNavigate` |
| `@SdTabComponent` | `info` of the outlet |
| `SD_TAB`, `tabInfoChanges`, `tab.beforeClose` | `useSdTab` |
| `SdTabRouterService.close`, `closeOthers`, `currentTab`, `currentKey` | The same. Both methods return a promise. |
| `events`, `actions`, `builders` | `tabs.subscribe`, `active` in a page |
| Closes a page with unsaved changes at once, without `beforeClose` | It asks. |
| The pages move in the document with their tabs | They stay in place, and keep their scroll position. |
| A dragged tab floats under the pointer | The tab itself moves to its new place. |
