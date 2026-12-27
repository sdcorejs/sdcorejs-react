# Keycloak

Signs users in with Keycloak, keeps the access token fresh and sends it to your API.

Install the client. It is an optional package, so an application without Keycloak does not carry it.

```powershell
npm install keycloak-js@26
```

```tsx
import { SdKeycloakInterceptor, SdKeycloakProvider, SdKeycloakService } from '@sdcorejs/react/modules/keycloak';

const keycloak = new SdKeycloakService();
const services: SdServicesConfiguration = { interceptors: [() => new SdKeycloakInterceptor(keycloak)] };
const realm = {
  url: 'https://sso.example.com',
  realm: 'shop',
  clientId: 'portal',
  secureRoutes: ['/api/v1'],
};

<SdKeycloakProvider service={keycloak} configuration={realm} loading={<Splash />}>
  <SdServicesProvider configuration={services}>
    <App />
  </SdServicesProvider>
</SdKeycloakProvider>;
```

The application appears after Keycloak has answered, also when nobody is signed in. `useSdKeycloak()` gives `authenticated`, `login` and `logout`. Combine it with the [sign-in module](../auth/sd-auth.md):

```ts
const auth: ISdAuthConfiguration = {
  action: { signout: keycloak.logout },
  guard: { auth: () => keycloak.getIsAuthenticated() || keycloak.login().then(() => false) },
};
```

## Two pages to copy

Copy both files to the public folder of the application:

| File in `@sdcorejs/react/dist/modules/keycloak/htmls` | Purpose |
| --- | --- |
| `silent-renew.html` | Finds out in the background whether the user is signed in. Add it to the redirect addresses of the client in Keycloak. |
| `auth-keycloak-error.html` | Opens when Keycloak does not answer. It works without the application. |

`silentRenewUrl` and `authErrorUrl` give them other names.

## Which requests carry the token

Only those that `secureRoutes` covers. `/api/v1` covers `/api/v1/users` of the same site, not `/api/v1beta` and no other site. Write the whole address for another site: `https://api.example.com/v1`. Without routes no request carries the token, and the console says so. Pass `[]` when that is what you want.

A token that ends within 30 seconds is renewed first. When it cannot be renewed, the request fails and the sign-in page opens.

`configuration` can also be `{ loadTenantConfig }`, a function that loads the realm first. `service.keycloak` is the client of `keycloak-js`, for roles and claims.

## Contract

Source [Angular v19 keycloak](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/modules/keycloak).

| Angular | React |
| --- | --- |
| `SdKeycloakModule.forRoot(config)`, `provideSdKeycloak(config)` | `SdKeycloakProvider` |
| `SdKeycloakService` with `login`, `logout`, `getToken`, `getIsAuthenticated` | Same names. |
| `SdKeycloakInterceptor` | Same name, in `interceptors` of the services. |

The [tests](src/keycloak.spec.tsx) run against a stand-in for `keycloak-js`. The module has not been tested with a real Keycloak server.
