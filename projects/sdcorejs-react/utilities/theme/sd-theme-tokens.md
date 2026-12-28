# Color tokens

Read the colors of the current theme, for example for a chart that draws on a canvas.

```ts
import { readSdTokens } from '@sdcorejs/react/utilities/theme';

const { primary, success, text } = readSdTokens(chartElement, ['primary', 'success', 'text']);
```

In CSS use the variable itself, such as `var(--sd-primary)`. It follows the theme without code.

The tokens belong to `SdCoreProvider`, so pass an element inside it. Without an element the first provider on the page is used. Read again after the theme changes. A derived color can be a `color-mix(…)` expression, which a canvas in a current browser accepts. Tokens without a value are left out, and the result is empty on the server.

`SD_COLOR_TOKENS` lists every name:

- `primary`, `secondary`, `info`, `success`, `warning` and `error`, each also with `-contrast`, `-light`, `-line`, `-dark`, `-dot`, `-solid` and `-solid-contrast`
- `status-<info|success|warning|error>-bg` and `-fg`
- `black` and `black-contrast`, the strongest neutral pair: black on white, or the text color on the surface in the dark theme
- surfaces, text, borders, links, overlays and the states of controls

## Contract

Source [Angular v19 utilities/theme](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/utilities/theme).

| Angular | React |
| --- | --- |
| `readSdTokens(element, tokens)`, `<html>` by default | Same signature, the first `SdCoreProvider` by default |
| Ramps such as `primary-50` to `primary-950` | Not in the React stylesheet, so not in the list |

## Status

Partial. The color ramps are missing. A [test](src/theme-tokens.spec.tsx) keeps the list equal to the stylesheet and the provider. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#found-side-by-side). The list has every other color token of Angular.
