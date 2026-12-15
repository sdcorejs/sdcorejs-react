# Application services

The reference is Core Angular `81176b46ae4ce4642163adc8b62b9a67483c4be8` under `versions/v19/projects/sdcorejs-angular/services/`. Each row links the equivalent React module. The graph, key, envelope, cache, storage and overlay algorithms and related tests are adapted from this MIT-licensed source (see the package LICENSE). The React implementation has no Angular runtime dependency.

| Reference source and specs | React contract | Defaults and behavior to check | Differences |
| --- | --- | --- | --- |
| `api/src/api.service.ts`, `api.model.ts`, `interceptors/api.interceptor.ts`, `api-host.ts` | [SdApiService](api/sd-api.md) | GET deduplication, 1000 ms replay, 60000 ms timeout, retry opt-in, one abort signal per caller, HTTP and envelope failures | Fetch and explicit handler registration replace HttpClient, DI and router discovery |
| `cache/src/cache.service.ts`, `cache.model.ts` | [SdCacheService](cache/sd-cache.md) | 500-entry memory LRU, identity, TTL, shared loaders, removal, late results and release | Synchronous subscriptions replace RxJS |
| `date-time/src/date-time.service.ts` | [SdDateTimeService](date-time/sd-date-time.md) | Zone-local carrier conversion, historical offsets, parsing and exclusive day bounds | The date hook depends only on SdCoreProvider. |
| `storage/src/storage.service.ts`, `storage.model.ts` | [SdStorageService](storage/sd-storage.md) | Local by default, explicit namespace, version, silent writes, refresh, defaults, unavailable storage | Injectable storage adapter and subscriptions |
| `persistence/src/{graph-serializer,persistence-key,persistence-envelope,storage-adapter}.ts` | [SdGraphSerializer and adapters](persistence/sd-persistence.md) | Version 1, shared references, bounded parsing, tombstones and corruption | Optional browser document passed directly |
| `loading/src/loading.service.ts`, `loading-rendering.spec.ts` | [SdLoadingService](loading/sd-loading.md) | Body by default, reference-counted overlays, original aria-busy restored on final release | Explicit teardown and document, reduced-motion support |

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

Keep configuration identity stable. Replacing it creates a fresh service scope. Nested providers have separate in-memory state. Browser storage is shared by origin, so use different namespaces for different applications or accounts. Each hook requires a provider. Standalone classes require explicit `destroy()` on teardown. Network requests begin only on explicit calls. Do not create handles or start tasks during render.
