# SdLayout

The frame of an application: a sidebar with the menu and the account, and the page beside it. On a phone the sidebar turns into a drawer or a sheet. Four versions are ready, and a user can change between them without losing the page.

The pages inside have their own guides: [SdPage](sd-page.md) for the frame of a page, and [SdPageList](sd-page-list.md) for a page with one table.

## Usage

```tsx
import { SdLayout, SdLayoutProvider, type ISdLayoutConfiguration, type SdLayoutMenu } from '@sdcorejs/react/modules/layout';

const configuration: ISdLayoutConfiguration = {
  homeUrl: '/overview',
  sidebar: { version: 4, defaultTitle: 'Nhà Mộc', logoUrl: '/logo.svg' },
  userInfo: () => api.get('/me'),
  signout: () => auth.signout(),
  changePassword: () => auth.changePassword(),
  storageNamespace: () => auth.authInfo.value?.id,
};

const menus: SdLayoutMenu[] = [
  { id: 'overview', title: 'Tổng quan', icon: 'layout-dashboard', path: '/overview', permission: true },
  {
    id: 'sales',
    title: 'Bán hàng',
    icon: 'shopping-cart',
    children: [
      { id: 'orders', title: 'Đơn hàng', path: '/orders', permission: 'ORDER_VIEW', badge: { value: 3 } },
      { id: 'returns', title: 'Trả hàng', path: '/orders/returns', permission: 'RETURN_VIEW' },
    ],
  },
];

function Shell() {
  const { pathname, search, hash } = useLocation();
  return (
    <SdNavigationProvider url={pathname + search + hash} onNavigate={useNavigate()}>
      <SdLayoutProvider configuration={configuration}>
        <SdLayout menus={menus}>
          <Outlet />
        </SdLayout>
      </SdLayoutProvider>
    </SdNavigationProvider>
  );
}
```

Put `SdCoreProvider` and `SdServicesProvider` around it. Menu entries with a `permission` also need `SdPermissionProvider` with an `SdPermissionGuard` inside. The guard loads the permissions before the layout appears. Without it the menu leaves out every entry that has a code:

```tsx
<SdPermissionProvider configuration={{ loadPermissions }}>
  <SdPermissionGuard loading={<Splash />}>
    <SdLayoutProvider configuration={configuration}>
      <SdLayout menus={menus}>{page}</SdLayout>
    </SdLayoutProvider>
  </SdPermissionGuard>
</SdPermissionProvider>
```

Keep `configuration` and `menus` outside the component or in a `useMemo`.

[SdNavigationProvider](../../core/README.md#navigation) connects the menu to your router. Without it a menu entry loads its page. The example uses `useLocation`, `useNavigate` and `Outlet` of React Router. The library does not depend on a router.

The page scrolls inside the layout, not in the window. The layout is as high as the window. Set `--sd-layout-height` when something stands above it. The print shows the page alone, from its first to its last line and with every row of its table.

## Versions

| `version` | Wide window | Phone |
| --- | --- | --- |
| 1 | A rail of modules and a panel with the entries of one module | A drawer |
| 2 | A rail with names. A module opens over the page. | A bar at the bottom and a sheet |
| 3 | One column with pins, recent pages and the menu. It folds to a rail. | A drawer |
| 4 | Version 3 with sections, badges, states, a search with results and colors from the theme | A bar with search, a drawer, and a bar at the bottom if you want one |

Use version 4 for a new application. The others are for applications that have them already.

| Field of `sidebar` | Version | Meaning |
| --- | --- | --- |
| `logoUrl`, `defaultTitle` | all | Logo and name of the application. In versions 1 and 2 the logo leads to `homeUrl`. |
| `pin.enabled` | all | Let the user pin pages. On by default, except in version 1. |
| `context` | all | The [context switcher](#context). |
| `brandColor`, `brandLightColor` | 1 | Color of the open module and page. |
| `interaction` | 2 | `click`, or `hover-lock`: a module opens on hover and a click keeps it open. |
| `primaryMenuIds` | 2 | Up to three modules for the bar of a phone. The rest is under "More". |
| `defaultCollapsed` | 3, 4 | Start as a rail. The choice of the user wins. |
| `recent` | 3, 4 | `enabled`, and `maxItems` with 5 by default. |
| `itemShape` | 4 | `pill` or `soft` |
| `density` | 4 | `compact` (36 and 32 pixels) or `comfortable` (40 and 34). A touch screen always has 44 pixels. |
| `collapsedGroup` | 4 | A click on a group of the rail opens a `flyout`, or unfolds the sidebar with `expand`. |
| `mobile.bottomBar` | 4 | Up to four ids of the menu for a bar at the bottom of a phone. |

`mobileBreakpoint` is the width below which the phone form starts, 1024 by default.

`sidebar` and `userInfo` are values or functions. A function may return a promise or an observable. The layout stays empty until both are known. `useSdLayout()` gives them to your components, with `homeUrl` and the `service`. `service.setSidebar(…)` and `service.setUserInfo(…)` change them on the page.

## Menu

An entry has a `path`, or `children`. Give every entry an `id`: pins, recent pages and open groups are kept under it.

**An entry with a path needs a `permission`.** Without one it is left out, so that a page nobody thought about is not shown by accident. `true` is for everyone. A code asks `SdPermissionProvider`, and `permissionKey` names one of several sources. A group disappears with its last entry. Hiding an entry does not protect the page. Put [SdPermissionGuard](../permission/sd-permission.md) around it, and check every request on the server.

`path` is an address of the application with an optional `queryParams`, or an `http(s)` address, which opens in a new tab. Other addresses such as `javascript:` are left out. The entry with the longest matching path is the open page: `/orders/42` marks "Đơn hàng".

These fields are for version 4. The others ignore them:

| Field | Meaning |
| --- | --- |
| `section` | Heading above the entries of the first level with the same text |
| `badge` | Work that waits, for example `{ value: 3 }`. With `color` or `type` it is a pill, which also shows on the rail. |
| `status` | State of a system, for example `{ label: '1 running', tone: 'success', live: true }`. `live` shows its dot on the rail. |
| `comingSoon` | Shows "Soon" and does not open. Versions 1 to 3 open the page. |
| `placement: 'bottom'` | Puts an entry of the first level above the account |
| `defaultCollapsed` | A group that starts closed, unless the page is inside |

A row shows one of them at its end: first `comingSoon`, then `badge`, then `status`.

`Ctrl+K`, or `⌘K` on a Mac, opens the search of version 4. The search of every version ignores accents: "don" finds "Đơn hàng".

For a menu of your own there are `filterLayoutMenus`, `searchAvailableMenuLeaves`, `searchMenuLeaves`, `flattenMenuLeaves`, `groupMenusBySection`, `resolveActiveMenuPath` and the functions beside them. They work without React.

## Account

The layout shows `fullName`, or else `username`, or else `email`. The menu has an entry for each of `updateProfile`, `setting`, `notification` and `changePassword` that you give, and always `signout`. `notification.count` is a number or a source of numbers, such as an observable. The menu shows at most "99+", and nothing for zero.

## Context

Let the user choose what they work in, such as a store:

```ts
const sidebar = {
  version: 4,
  context: { label: 'Cửa hàng', items: stores.map(({ id, name, address }) => ({ id, title: name, subtitle: address })) },
} satisfies ISdSidebarConfiguration;
```

The layout keeps the choice and loads the page again after a change, so no request mixes two stores. The switcher has a search when there are more than seven items. When the kept choice is no longer in `items`, the first item takes its place.

To send the context with the first request, make the service outside React:

```ts
export const layout = new SdLayoutService(configuration);
export const withStore: SdApiInterceptorFactory = () => ({
  intercept(url, init, next) {
    const headers = new Headers(init.headers);
    headers.set('X-Store', layout.context.getCurrentContext()?.id ?? '');
    return next(url, { ...init, headers });
  },
});

<SdLayoutProvider service={layout}>…</SdLayoutProvider>;
```

Pass `withStore` to the [interceptors](../../interceptors/sd-interceptors.md) of `SdServicesProvider`.

A tab keeps its context while another tab changes it. It says so and offers to load the page again. The server must check that the user may work in the context.

## Several users of one browser

Pins, recent pages and the context are kept in this browser. `storageNamespace` keeps those of each user apart. Without it, call `service.storage.clear()` at the sign-out, while the user is still known.

The entries have the names of Angular. A React and an Angular application at one address share them.

## Pages

`SdForbiddenPage`, `SdNotFoundPage` and `SdHomePage` are ready pages for your routes. The first two have a button that leads to `homeUrl`. The start page goes on to `homeUrl` when that is another address. Put `SdForbiddenPage` outside `SdPermissionGuard`.

## Contract

Source [Angular v19 layout](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/modules/layout).

| Angular | React |
| --- | --- |
| `<sd-layout [menus]>` | `SdLayout` with `menus` and the page as its children |
| `SD_LAYOUT_CONFIGURATION`, `SD_LAYOUT_STORAGE_NAMESPACE`, `SD_LAYOUT_CONTEXT_RUNTIME` | `configuration` of `SdLayoutProvider`, with `storageNamespace` and `contextRuntime` |
| `SdLayoutService` with the signals `sidebar` and `userInfo` | `useSdLayout()`, and `service.setSidebar`, `service.setUserInfo` |
| `SdLayoutContextService`, `SdLayoutStorageService`, `SdLayoutNavigationStateService` | `service.context`, `service.storage`, `service.navigation` |
| `MenuPipe` | `filterLayoutMenus(menus, hasPermission)` |
| Routes of `SdLayoutModule` | `SdForbiddenPage`, `SdNotFoundPage`, `SdHomePage` |
| `<sd-sidebar-v4>` and the other parts, `HighlightSearchPipe`, `MenuFocusPipe` | Internal parts of `SdLayout` |
| `SD_LAYOUT_DEMO_FALLBACK` | Not ported. Give the demo a user. |
| `SdLayoutResponsiveService`, `SD_LAYOUT_VIEWPORT` | [SdViewportService](../../services/viewport/sd-viewport.md) |
| `resolveTabName` | `useSdTab({ name: t(…) })` |

What behaves differently is in the [known differences](../../../../docs/parity/known-differences.md#layout). The most visible ones:

- The page scrolls inside the layout in every version. In Angular this is so in version 1 only.
- Pins and recent pages stay when the menu shrinks for a while, for example before the permissions are loaded. Angular deletes them.
- The rail marks the open group, Escape returns the focus to the button that opened a panel, and a press outside closes it.

## Status

Verified at `085d4788`. The [tests](src/layout.component.spec.tsx) and the [browser checks](../../../../e2e/layout.spec.ts) cover the four versions, the phone forms, the context and the keyboard. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) ran in Angular. A real phone, Safari, Firefox and screen readers have not been tested.
