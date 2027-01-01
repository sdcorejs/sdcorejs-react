# Application services

The reference is Core Angular `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144` under `versions/v19/projects/sdcorejs-angular/services/`. Each row links the equivalent React module. The graph, key, envelope, cache, storage and overlay algorithms and related tests are adapted from this MIT-licensed source (see the package LICENSE). The React implementation has no Angular runtime dependency.

| Reference source and specs | React contract | Defaults and behavior to check | Differences |
| --- | --- | --- | --- |
| `api/src/api.service.ts`, `api.model.ts`, `interceptors/api.interceptor.ts`, `api-host.ts` | [SdApiService](api/sd-api.md) | GET deduplication, 1000 ms replay, 60000 ms timeout, retry opt-in, one abort signal per caller, HTTP and envelope failures | Fetch and explicit handler registration replace HttpClient, DI and router discovery |
| `cache/src/cache.service.ts`, `cache.model.ts` | [SdCacheService](cache/sd-cache.md) | 500-entry memory LRU, identity, TTL, shared loaders, removal, late results and release | Synchronous subscriptions replace RxJS |
| `date-time/src/date-time.service.ts` | [SdDateTimeService](date-time/sd-date-time.md) | Zone-local carrier conversion, historical offsets, parsing and exclusive day bounds | The date hook depends only on SdCoreProvider. |
| `excel/src/lib/*.ts` | [SdExcelService](excel/sd-excel.md) | Field, title and description rows, 10 MB uploads, formulas from data stay text | Optional peer dependency with its own import path |
| `storage/src/storage.service.ts`, `storage.model.ts` | [SdStorageService](storage/sd-storage.md) | Local by default, explicit namespace, version, silent writes, refresh, defaults, unavailable storage | Injectable storage adapter and subscriptions |
| `persistence/src/{graph-serializer,persistence-key,persistence-envelope,storage-adapter}.ts` | [SdGraphSerializer and adapters](persistence/sd-persistence.md) | Version 1, shared references, bounded parsing, tombstones and corruption | Optional browser document passed directly |
| `loading/src/loading.service.ts`, `loading-rendering.spec.ts` | [SdLoadingService](loading/sd-loading.md) | Body by default, reference-counted overlays, original aria-busy restored on final release | Explicit teardown and document, reduced-motion support |
| `task/src/*.ts` | [SdTaskService](task/sd-task.md) | Polling, server-sent events, retries and shared owners | One snapshot per task replaces the signals |
| `notify/src/*.ts` | [SdNotifyService](notify/sd-notify.md) | Five messages, half a second to collect errors, 3000 and 5000 ms, at the top right | React nodes replace sanitized HTML. `notify` of `SdServicesProvider` sets the place, in place of `SD_NOTIFY_CONFIGURATION` |
| `confirm/src/lib/confirm.service.ts` | [SdConfirmService](confirm/sd-confirm.md) | Seven questions, rejects with `'CANCEL'` | React nodes replace HTML, sheet by window width |
| `viewport/src/*.ts` | [SdViewportService](viewport/sd-viewport.md) | Breakpoints at 0, 768 and 1024 pixels | One snapshot replaces the signals |
| `unsaved-changes/src/*.ts` | [SdUnsavedChangesService](unsaved-changes/sd-unsaved-changes.md) | One dialog per scope with stay, discard and save, page guard while something changed | A hook replaces the form adapter, the router guard stays with the application |

Every service except the date-time service [ran side by side](../../../scripts/parity/README.md#compare-side-by-side) with that revision. The date-time service has its own [comparison](date-time/sd-date-time.md).

## React scope

```tsx
import { SdServicesProvider, useSdApi, useSdLoading } from '@sdcorejs/react/services'

const configuration = { storage: { namespace: 'orders' }, cache: { namespace: 'orders' } }

function Refresh({ onCount, onError }: { onCount: (n: number) => void, onError: (error: unknown) => void }) {
  const api = useSdApi()
  const loading = useSdLoading()
  return <button onClick={() => {
    void loading.run(() => api.get<string[]>('/orders')).then(rows => onCount(rows.length), onError)
  }}>Refresh</button>
}

export function Orders() {
  return <SdServicesProvider configuration={configuration}>
    <Refresh onCount={console.log} onError={console.error} />
  </SdServicesProvider>
}
```

Keep configuration identity stable. Replacing it creates a fresh service scope. Nested providers have separate in-memory state, except for messages, questions, the viewport and unsaved changes. A page has one set of these, so an inner provider uses those of the outer one. Two providers beside each other, for example in two micro-frontends on one page, each show their own messages in the same corner, where they cover each other. Put one provider around both. Browser storage is shared by origin, so use different namespaces for different applications or accounts. Each hook requires a provider. Standalone classes require explicit `destroy()` on teardown. Network requests begin only on explicit calls. Do not create handles or start tasks during render.
