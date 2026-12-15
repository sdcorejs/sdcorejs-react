# Data attributes

Import sdIsEmpty and sdSerializeDataValue from @sdcorejs/react/utilities/data-state. Empty arrays count as empty and serialize to []. Keep passwords and secrets out of data attributes. Includes the v19 utilities/data-state contract, with an empty string fallback when a custom toJSON returns undefined.

## Comparison evidence

At Angular `81176b46ae4ce4642163adc8b62b9a67483c4be8`, [source and tests](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/utilities/data-state/src) agree with the exported React signature `sdIsEmpty(value: unknown): boolean`. The implementation recognizes only null, undefined, an empty string and empty arrays. The equality comparisons are strict, including for browser legacy objects.

A direct comparison with the built ESM entry covered 28 inputs including nullish values, primitive edge cases, arrays and sparse arrays, dates, collections, typed arrays, a cycle and a custom serializer. There were zero emptiness mismatches. Exactly one serialization mismatch came from an object whose toJSON omits itself. Keep the serialization baseline null. See [regressions](src/data-state.spec.ts) and the [independent consumer](../../../../scripts/consumer.mjs). Recheck with `npm run parity:verify -- --live sdIsEmpty` in the React workspace.
