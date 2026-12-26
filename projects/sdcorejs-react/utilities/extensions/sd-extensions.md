# Helper functions

Functions without React, imported from `@sdcorejs/react/utilities/extensions`.

## Find text

```ts
sdFindHighlightRanges('Đường Trần Phú', 'duong'); // [{ start: 0, end: 5 }]
sdNormalizeSearchText('Đà Nẵng'); // "da nang"
```

The comparison ignores case and accents. The ranges belong to the original text. [SdHighlight](../../components/highlight/sd-highlight.md) marks them for you.

## URLs

Check an address that comes from data before you use it.

| Function | Answer |
| --- | --- |
| `sdIsExternalHttpUrl(url)` | Is it an absolute `http` or `https` address? |
| `sdOpenExternal(url)` | Opens such an address in a new tab that cannot reach this page. Any other address does nothing. |
| `sdIsSafeResourceUrl(url)` | Can it be an image or a download? Accepts `http`, `https`, relative, `blob:`, and `data:` with an image or PDF. |
| `sdIsAllowedOrigin(url, origins)` | Is it on this origin or a listed one? |
| `sdMatchesSecureRoute(url, routes)` | May the request carry credentials? `/api/v1` covers `/api/v1/users`, not `/api/v1beta`. |
| `sdIsPathPrefix(prefix, path)` | The path comparison of the previous row |
| `sdParseUrl(url, base)` | The parsed `URL`, or undefined |
| `sdResolveBaseOrigin(origin)` | The origin for relative addresses. `SD_NON_BROWSER_ORIGIN` on the server. |

A value that cannot be parsed is refused. So is an address with a user name, because `https://bank.example@evil.example` leads to `evil.example`.

## HTML of an editor

```ts
const html = sdSanitizeEditorHtml(value);
```

It removes scripts, event handlers, frames, form controls and unsafe URLs, and keeps formatting, tables, images and inline styles. Clean input is returned unchanged. On the server the whole text is escaped. Use [sdSafeHtml](../../pipes/sd-pipes.md#html-from-data) to show HTML, because it also removes styles, ids and `data-*`. It keeps the text of form controls.

Check HTML on the server as well. A browser check does not protect other clients.

## SdUtilities

| Method | Purpose |
| --- | --- |
| `upload(option)` | Open the file picker. Null after cancel. A refused file rejects. |
| `download(fileOrUrl, name)` | Save a file, or open an external address. An unsafe address is ignored. |
| `downloadBlob`, `copyToClipboard` | Save a blob, copy text |
| `allWithPaging(load, pageSize)` | Read pages of 1000 rows until all rows have arrived. Rows with a `total` of 0 are kept; Angular drops them |
| `changeAliasLowerCase` | Lower case text without accents and punctuation |
| `randomId`, `generateUuid`, `hash` | Keys. `hash` is not for passwords or signatures. |
| `parseQueryParams`, `getNestedValue` | Read a query string, read a value by a path |
| `isMobile`, `isIncognito` | Guesses about the browser |

`ObjectUtilities` is the module of `@sdcorejs/utils/fns`.

## Contract

Source [Angular v19 utilities/extensions](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/utilities/extensions).

| Angular | React |
| --- | --- |
| URL, search and HTML functions | Same names and results |
| `SdUtilities` | Same methods, built on `@sdcorejs/utils`. `getClientPublicIp` is left out. Angular has deprecated it. |
| A local `ObjectUtilities` | The one of `@sdcorejs/utils` |

## Status

Partial. `getClientPublicIp` is missing. The tests cover [text](src/text-search.spec.ts), [URLs](src/url-safety.spec.ts), [HTML](src/html-sanitizer.spec.ts) and [SdUtilities](src/utilities.spec.ts). The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#found-side-by-side). The file picker and the downloads of SdUtilities were not compared.
