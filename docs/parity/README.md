# Angular compatibility

The immutable comparison input in angular-inventory.json records entry dependencies, assets, pattern documents and exported declarations. Identify a symbol by source path and exported name. Component signatures come from static declarations. Methods, transforms, inherited bindings, view queries and dynamic behavior still need manual inspection. A shared TypeScript candidate must pass a runtime dependency review.

angular-baseline.json records decisions against that scan. A null angularBaseline means no full verification. Use inventorySha for **comparison only**. Implementation, API, behavior and executed checks are distinct. Do not regenerate this file over reviewed work. Reconcile additions, removals, aliases and changes individually. The roadmap assigns one owning task per symbol, with package reviews covering remaining exports.

`missingProperties` and `missingEvents` list what is still open. `leftOutProperties` and `leftOutEvents` hold what React does without on purpose, each with its reason: a setting of Angular Material, or a name that Angular declares and never uses. A verified component has nothing missing.
