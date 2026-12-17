# SdApiService

```ts
import { SdApiService, SdApiError } from '@sdcorejs/react/services/api'

const api = new SdApiService({
  fetch: async () => Response.json([{ id: 1 }]),
  handlers: [{ hosts: ['/orders'], timeout: 5000 }],
})
const controller = new AbortController()
try {
  const rows = await api.get<{ id: number }[]>('/orders', {
    params: { page: 1, active: true },
    signal: controller.signal,
    retry: { attempts: 2, delayMs: 100, backoff: 2 },
    cacheOption: { ttlMs: 30000, namespace: 'orders' },
  })
  console.log(rows[0]?.id)
} catch (error) {
  if (error instanceof SdApiError) console.warn(error.message)
  else throw error
} finally {
  api.destroy()
}
```

In components, call `useSdApi()` from `@sdcorejs/react/services` and let the provider dispose of the instance. Pass a caller-owned signal and abort it during effect cleanup. Set `loading: true` or a selector for one overlay per caller. `get<T>`, `post<T>`, `put<T>`, `patch<T>` and `delete<T>` return the body as a Promise. The generic defaults to unknown. Validate untrusted results in a mapper. JSON is the default, with text, blob and arraybuffer alternatives. Empty JSON bodies resolve to null. A successful response that is not valid JSON rejects with `SdApiHttpError`, with the text in `body`.

Matching uses exact HTTP(S) origin, longest path prefix by segment and registration order to break ties. Use `api.registry.register({ handlers })` for dynamic configuration and invoke its returned cleanup. `intercept` runs before key generation so post-interception headers separate callers. `beforeRemote` runs for each attempt. `afterRemote` receives the consumed Fetch response or an error. A failed error hook preserves the original failure. Business envelopes with `ok: false` reject with `SdApiError` and preserve `.body` before `mapResponse`. HTTP failures reject with `SdApiHttpError` carrying status and body. Network failures have status zero. Timeouts and cancellation reject with names `TimeoutError` and `AbortError`.

- GET requests share pending work and replay success for 1000 ms. Set `dedupeWindowMs: 0` for pending work only, or `dedupe: false` to bypass sharing. Mutations require explicit opt-in. Cancellation stops the transport and pending retries when the final caller leaves.
- The default attempt timeout is 60000 ms. Zero or less means no limit. A request override wins over the handler. Retries default to zero, cap at ten and cover timeouts, network errors and HTTP 408, 425, 429, 500, 502, 503 and 504. A custom one-based `retryWhen` replaces the predicate. Mutations also require `mutations: true`.
- Explicit cache entries are separate from replay. Use graph-compatible results only. Partition the cache per user or tenant and recreate the scope when authentication changes, especially for cookie-authenticated requests. Avoid persistent storage for sensitive data. Never include credentials in URLs.
- `uploadFile` sends one file in a FormData field named `file`. The file must have an extension. `upload` uses the shared browser picker and resolves to undefined on cancellation.

A request sends `Accept: application/json, text/plain, */*` unless you set that header. A space in `params` is written as `%20`. Two requests share one result when only the order of their parameters differs.

Compared with [Angular v19](../README.md), the transport is Fetch. HttpContext, transfer cache, progress events and automatic router registration are absent. Requests with non-graph bodies such as FormData bypass both cache layers. Request keys are React-specific. Interception runs once per caller, including cache lookups. A retry reuses that request. See [tests](api.service.spec.ts) for cancellation, failure and timer behavior.

## Interceptors

Pass `interceptors` to `SdServicesProvider` to add a header, sign out or explain a lost connection for every request. See [interceptors](../../interceptors/sd-interceptors.md).
