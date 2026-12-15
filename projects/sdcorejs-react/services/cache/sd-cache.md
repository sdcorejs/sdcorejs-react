# SdCacheService

```ts
import { SdCacheService } from '@sdcorejs/react/services/cache'

const cache = new SdCacheService({ maxMemoryEntries: 100 })
const users = cache.create<string[]>('users', { ttlMs: 60000, version: 2 })
const unsubscribe = users.observer.subscribe(value => console.log(value?.length))
try {
  await users.load(async () => ['An'])
  users.remove()
} finally {
  unsubscribe()
  users.release()
  cache.destroy()
}
```

Use `useSdCache()` from `@sdcorejs/react/services` inside a provider. Release component-created handles during cleanup. The provider owns the service. Reads and writes clone graph values. The default memory LRU retains 500 entries. Active handles keep their own snapshots across eviction. Positive `ttlMs` takes precedence over `hours`. Reads expire entries at the deadline. Namespace, version, area, TTL, args, defaults and serializer settings participate in identity. Session and local caches use the [persistence format](../persistence/sd-persistence.md).

`get()` returns the configured default on a miss. Use `has()` or `snapshot()` to distinguish absence from a stored undefined. Concurrent misses share one loader. A late completion cannot overwrite a newer value or repopulate a removed generation. A nullish loader result is returned without storing it. Remote callbacks are serialized per identity and a failed lookup falls back to the loader. Caller-owned loaders must handle their own cancellation.

`release()` detaches the handle while retaining the backing entry. `destroy()` on a memory handle also drops its entry. `remove()` invalidates the backing entry even after release and reopening. This fixes the retained-memory case in the [compared Angular implementation](../README.md). RxJS is replaced by a synchronous observer whose subscription returns a cleanup function. See [tests](cache.service.spec.ts).
