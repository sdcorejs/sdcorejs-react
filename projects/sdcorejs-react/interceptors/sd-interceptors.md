# Interceptors

An interceptor sees every request of [SdApiService](../services/api/sd-api.md), including each retry.

```tsx
import { SdNoInternetInterceptor, SdUnauthorizedInterceptor } from '@sdcorejs/react/interceptors';

const services: SdServicesConfiguration = {
  interceptors: [
    (context) => new SdNoInternetInterceptor(context, { probeUrl: '/health.txt' }),
    () => new SdUnauthorizedInterceptor({ signout }),
  ],
};

<SdServicesProvider configuration={services}>
  <App />
</SdServicesProvider>
```

Keep the configuration outside the component, because a new one creates new services. The first interceptor is the outermost. `context` has `notify`, the translator `t`, and `fetch` without interceptors. Requests made with `window.fetch` are not seen.

## SdNoInternetInterceptor

| Failure | Message |
| --- | --- |
| No connection | Stays until the connection is back, with a button that reloads the page. The connection is checked every three seconds. |
| The browser blocked the request, for example by CORS | An error |
| Status 503 | A warning about maintenance |

A request without an answer does not say why it failed. The interceptor then asks for `probeUrl`, `/favicon.ico` by default. Any answer proves a connection, also 404. Use a small static file on the same origin. Failures that arrive together show one message. A request your code cancelled shows none. The caller still receives the error.

`reload` replaces reloading the page.

## SdUnauthorizedInterceptor

It calls `signout` when a request is answered with 401, at most once in three seconds. The caller still receives the error.

## Write your own

```ts
const withToken: SdApiInterceptorFactory = () => ({
  intercept(url, init, next) {
    if (!sdMatchesSecureRoute(url, ['/api'])) return next(url, init);
    const headers = new Headers(init.headers);
    headers.set('Authorization', 'Bearer ' + readToken());
    return next(url, { ...init, headers });
  },
});
```

Create it without side effects and stop timers in `destroy()`. Send a token only to addresses you know. `sdMatchesSecureRoute` comes from [the URL helpers](../utilities/extensions/sd-extensions.md#urls).

## Contract

Source [Angular v19 interceptors](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/interceptors).

| Angular | React |
| --- | --- |
| `HTTP_INTERCEPTORS` | `interceptors` of `SdServicesProvider` |
| `SD_NO_INTERNET_PROBE_URL` | `probeUrl` |
| `new SdUnauthorizedInterceptor({ signout })` | Same options |
| Every request of `HttpClient` | Every request of `SdApiService` |

## Status

Verified at `4aa403a1`. The [tests](src/interceptors.spec.tsx) cover order, retries, messages, cancellation and teardown with a simulated network. The [same steps](../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../docs/parity/known-differences.md#found-side-by-side). A real lost connection has not been tested.
