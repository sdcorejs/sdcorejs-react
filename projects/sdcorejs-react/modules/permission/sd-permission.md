# Permissions

Load the permission codes of the user and show only what they may use.

These checks decide what the page shows. They protect nothing: the server has to check every request itself.

```tsx
import { SdPermission, SdPermissionGuard, SdPermissionProvider } from '@sdcorejs/react/modules/permission';

const permissions = { loadPermissions: () => api.get<string[]>('/me/permissions') };

<SdPermissionProvider configuration={permissions}>
  <SdPermissionGuard loading={<Splash />}>
    <App />
  </SdPermissionGuard>
</SdPermissionProvider>;

// Anywhere inside:
<SdPermission permission={['ORDER_UPDATE', 'ORDER_ADMIN']}>
  <SdButton title="Edit" />
</SdPermission>;
```

Of several codes, one is enough. An empty `permission` is refused and logged, because it is usually a typo. Use `SD_PERMISSION_PUBLIC` for something everyone may see.

## Pages

`SdPermissionGuard` with a `permission` refuses the page to other users. It runs `onForbidden` and shows `fallback`.

With a router that has loaders, make the service yourself and use it in both places:

```ts
export const permissionService = new SdPermissionService(permissions);

const order = {
  path: 'orders',
  loader: async ({ request }) => {
    if (!(await permissionService.canActivateChild({ permission: 'ORDER_VIEW' }, request.url))) throw redirect('/403');
    return null;
  },
};

<SdPermissionProvider service={permissionService}>…</SdPermissionProvider>;
```

A route that does not name a permission is refused. This finds the page someone forgot.

## Configuration

| Field | Meaning |
| --- | --- |
| `loadPermissions` | The codes, as a list, a promise or an observable. A failed request counts as no permission. |
| `onForbidden` | Runs when a guard refuses a page. |
| `key` | Tells several sources apart. Pass a list of configurations, and `permissionKey` to the components. |
| `persistCache` | Keeps the codes in `sessionStorage`, so a reload does not ask again. Every script on the page can change them there. |
| `getToken` | The access token, for `getToken()` and `readUnverifiedTokenClaims()`. |
| `disabled` | Allows everything. For local tests. |

`useSdPermission()` gives `hasPermission`, `loaded` and the `service`. Call `service.reset()` when the user signs out. The next user must not inherit the codes.

## Contract

Source [Angular v19 permission](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/modules/permission).

| Angular | React |
| --- | --- |
| `*sdPermission="code"`, with `key` and `else` | `<SdPermission permission permissionKey fallback>` |
| `SdPermissionGuard` on routes | `<SdPermissionGuard>`, or `canActivate` and `canActivateChild` of the service |
| `SD_PERMISSION_CONFIGURATION` | `configuration` of the provider |
| `decodeToken()` | Not ported. It is deprecated. Use `readUnverifiedTokenClaims()`. |

Two calls at the same time share one request. A request that answers after `reset()` is dropped. In Angular it brings the codes of the earlier user back.

The [tests](src/permission.spec.tsx) cover sources, guards, the cache and signing out.
