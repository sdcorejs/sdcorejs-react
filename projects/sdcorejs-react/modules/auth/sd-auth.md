# Sign-in

Tells the components who is signed in, and how to sign out. SDCoreJS does not sign anyone in. It calls the functions of your application, or [Keycloak](../keycloak/sd-keycloak.md).

```tsx
import { SdAuthGuard, SdAuthProvider, useSdAuth, type ISdAuthConfiguration } from '@sdcorejs/react/modules/auth';

const auth: ISdAuthConfiguration = {
  action: { signout: () => session.end(), changePassword: () => router.navigate('/password') },
  guard: {
    auth: () => session.isActive(),
    portal: (url) => session.mayOpen(url),
    authInfo: () => session.user(),
  },
};

<SdAuthProvider configuration={auth}>
  <SdAuthGuard loading={<Splash />} fallback={<Navigate to="/login" />}>
    <App />
  </SdAuthGuard>
</SdAuthProvider>;

function UserName() {
  const { authInfo, signout } = useSdAuth();
  return <SdButton title={authInfo?.username ?? ''} onClick={() => void signout()} />;
}
```

Each function can return a value, a promise or an observable. When `authInfo` is an observable that emits again, the components follow.

- `SdAuthGuard` asks `guard.auth`, `SdPortalGuard` asks `guard.portal`. Without that function they refuse. Pass the address of the router as `url` to ask again for every page.
- `service.onSignout(listener)` hears of a sign-out. Clear the data of the user there, for example `permissionService.reset()`.
- A guard only hides the page. The server has to check every request.

For the loaders of a router, make an `SdAuthService` yourself, pass it as `service`, and call `service.canActivate('auth', url)`.

## Contract

Source [Angular v19 auth](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/modules/auth).

| Angular | React |
| --- | --- |
| `SD_AUTH_CONFIGURATION` | `configuration` of `SdAuthProvider` |
| `SdAuthService.authInfo` | `authInfo` of `useSdAuth()`, or the observable value `service.authInfo` |
| `SdAuthGuard`, `SdPortalGuard` on routes | Components with the same names, or `service.canActivate` |
| `signout()`, `changePassword()` | Same names. |

The [tests](src/auth.spec.tsx) cover the guards, a changing user and errors.
