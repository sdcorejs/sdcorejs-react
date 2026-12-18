# Read state

One description of a running read, shared by [SdTable](../../components/table/sd-table.md), [SdSelect](../../forms/select/sd-select.md) and your own lists.

```ts
import { combineReadStates, type SdReadState } from '@sdcorejs/react/utilities/read-state';

const state: SdReadState = { operation: 'TABLE', status: 'error', error };
```

`operation` is `TABLE`, `VALUE` or `SEARCH`. `status` is `idle`, `loading`, `ready`, `empty` or `error`. Only a failure has `error`.

A lookup field reads the saved value and the search results separately. `combineReadStates(value, search)` gives the state to show: a failed value first, then the search once it has started. Both remain available in `channels`.

## Contract

Source [Angular v19 utilities/read-state](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/utilities/read-state). The types and `combineReadStates` are the same. `SdReadChannel` and `cloneReadRequest` hold Angular signals and stay in Angular.

## Status

Partial. The contract was compared with the source above, and a [test](src/read-state.spec.ts) covers the order.
