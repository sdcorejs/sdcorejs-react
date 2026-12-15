# Persistence and graph format

```ts
import { SdGraphSerializer } from '@sdcorejs/react/services/persistence'

const codec = new SdGraphSerializer({ maxDepth: 32 })
const key = new Date(0)
const original = { key, index: new Map([[key, new Set([42n])]]) }
const restored = codec.parse<typeof original>(codec.stringify(original))
console.log(restored.index.get(restored.key)?.has(42n))
```

The v1 codec preserves dates, maps, sets, shared references, cycles, bigint, undefined, special numbers and null-prototype objects. It rejects unsupported prototypes, accessors, functions, symbols and sparse arrays. Invalid documents throw `SdPersistenceError` with a code. Limits may be lowered within `SD_GRAPH_HARD_LIMITS`. A type argument cannot validate application-specific data.

The [Angular v19](../README.md) key and envelope formats are retained. Keys use a deterministic graph identity and synchronous SHA-256. A digest does not encrypt the payload. The default serializer and storage adapter are suitable for non-sensitive state only. Legacy JSON records with data and createdOn fields migrate on read. Tombstones prevent removed records returning via the legacy fallback.

`SdBrowserStorageAdapter` uses the current document by default. Pass null for no browser access, or supply a custom `SdPersistenceStorageAdapter` to the provider. Reads distinguish found, absent and unavailable. Angular injection tokens are replaced by constructor arguments. See the [graph](graph-serializer.spec.ts), [key](persistence-key.spec.ts) and [envelope](persistence-envelope.spec.ts) tests.
