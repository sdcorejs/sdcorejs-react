# SdStorageService

```ts
import { SdStorageService } from '@sdcorejs/react/services/storage'

const storage = new SdStorageService({ namespace: 'orders', version: 2 })
const prefs = storage.create('preferences', { default: { compact: false } })
const unsubscribe = prefs.observer.subscribe(value => console.log(value.compact))
prefs.set({ compact: true })
prefs.refresh()
unsubscribe()
prefs.destroy()
storage.destroy()
```

Use `useSdStorage()` from `@sdcorejs/react/services` in a provider. Create handles in an effect or event and destroy them during cleanup. Local storage is the default. Set `type: 'session'` for session storage. Provide different namespaces for apps or users sharing an origin. No namespace is implicit. A key's area, namespace, version, arguments, default and serializer settings determine the persisted identity.

Live handles share cloned values. `setSilent` persists without notifying, `has` distinguishes a default from a saved value, and `remove` writes a tombstone. `refresh` re-reads the adapter and notifies only on changed content. A rejected write retains the current in-memory value until refresh. Missing or unavailable storage then returns the default or undefined. Handle destruction keeps persisted values. Read the [format notes](../persistence/sd-persistence.md) before migration.

Compared with [Angular v19](../README.md), `subject` and `observer` expose the same read-only synchronous subscription API. Subscribe to receive the current snapshot immediately and call the returned function to unsubscribe. Use the handle to write. See [tests](storage.service.spec.ts).
