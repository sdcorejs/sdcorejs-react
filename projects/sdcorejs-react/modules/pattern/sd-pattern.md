# Pattern screens

Sample screens on the real components: lists, details, forms, steps, a 360° profile and an inbox for approvals. They run on a mock API with fixed data, so a team can try them, read their code and copy the ones it needs. They are not screens for production, and no application has to install them.

```tsx
import { SdNavigationProvider } from '@sdcorejs/react';
import { SdPatternProvider, SdPatternRoutes } from '@sdcorejs/react/modules/pattern';
import { SdServicesProvider } from '@sdcorejs/react/services';

<SdServicesProvider>
  <SdNavigationProvider url={url} onNavigate={navigate}>
    <SdPatternProvider>
      <SdPatternRoutes basePath="/pattern" />
    </SdPatternProvider>
  </SdNavigationProvider>
</SdServicesProvider>;
```

Render `SdPatternRoutes` for every address below `basePath`, in an element with a height: the screens fill it and scroll inside. Load the module when the address needs it, for example with `lazy(() => import('./pattern-page'))`.

The texts of the screens are Vietnamese in every language, as they are sample code. The components inside follow the language of `SdCoreProvider`. Numbers follow `format.number` in tables, fields and details. Set `format: { number: '1.234.567,89' }` for the Vietnamese form 5.058.000.

## Screens

| Address | Screen |
| --- | --- |
| `product`, `product/create`, `product/:id/detail`, `product/:id/update` | A simple list with pages for the record |
| `order`, `order/create`, `order/:id/detail`, `order/:id/update` | Tabs, score cards, actions on many rows, an approval and lines edited in place |
| `customer`, `customer/:id/360`, `customer/:id/sheet` | Drawers over the list, a 360° profile and a sheet to print |
| `category` | A tree with drawers |
| `approval`, `approval/:id` | A list and the open record next to each other |
| `import`, `partner/create` | Steps from left to right and from top to bottom |
| `settings` | One record in several groups |

The first page lists them all. A bar below the screens changes the sample role, the delay and the simulated error, puts the sample data back and shows the code. The guides behind it (`README.md` and `docs/`) are Vietnamese. They name the rules for each kind of screen, and every code block in them comes from the running screens.

The code in "Xem source" imports from `@sdcorejs/react`. It also uses helpers and class names that the package does not export. Copy these from [the repository](https://github.com/sdcorejs/sdcorejs-react/tree/main/projects/sdcorejs-react/modules/pattern/src) with the feature: `core/routing`, `core/pattern-runtime.ts`, `services`, `utils`, and the part of `pattern.scss` for the screen.

## `SdPatternProvider`

| `configuration` | Type | Default |
| --- | --- | --- |
| `mockApi` | `boolean` | `true`. With `false` the services call a real API at `apiBaseUrl`, with the `api` of `SdServicesProvider` |
| `apiBaseUrl` | `string` | `'/pattern-api'`. Root-relative or an HTTP(S) address, without a query or a hash |
| `latencyMs` | `number` | `400`, for each answer of the mock API |
| `storage` | `'session' \| 'none'` | `'session'`: created, changed and deleted records stay for the browser tab |
| `forbiddenUrl` | `string` | None. The address that opens when a role may not see a screen |

The mock API answers only the requests of these screens. The sample roles and their permissions also exist only below this provider: the permissions of the application are neither read nor changed. Equal values in a new object keep the state of the screens.

A wrong `apiBaseUrl` throws while the provider renders.

## `SdPatternRoutes`

| Prop | Type | Default |
| --- | --- | --- |
| `basePath` | `string` | The root |
| `renderFailure` | `(failure: SdPatternFailure) => ReactNode` | A message in the place of the screen, with a button that leads back to the list. `failure` has `kind`, `retry` and `back` |

`failure.kind` is `'forbidden'`, `'not-found'` or `'unavailable'`. `failure.retry` is there when trying again can help.

## Address and unsaved changes

The module needs no router. It reads the address from `SdNavigationProvider` and calls its `onNavigate`. Without that provider the browser loads each page.

A screen with unsaved changes asks before another address opens, also for Back of the browser. When the router of the application asks by itself, leave the addresses of the pattern screens out of it, or the user gets two questions.

The title of the browser tab belongs to the application.

## Status

Ported from Angular v19 at `085d4788d`. Tests cover the mock API, the permissions of each role and the flows of the screens. A browser test creates, changes and deletes customers, creates and changes products, goes through the approvals, the import and the steps, and checks the layouts on a desktop and a phone in both themes.
