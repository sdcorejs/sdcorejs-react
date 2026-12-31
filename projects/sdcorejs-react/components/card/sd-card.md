# card

Compared with [Angular v19 components/card](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/components/card). The files below are relative to that entry. Load the Core stylesheet once in the application.

| Angular evidence | React API | Behavior to check |
| --- | --- | --- |
| `src/card.component.ts`, `card.utils.ts` | `SdCard<T>` with optional `content` or children | Static outside groups, select inside. Invalid behavior becomes static. Option permits selection, shortcut permits links, numeric zero stat suppresses links. Only built-in layouts handle loading and errors. Retry and actions are separate targets. |
| `src/card-group.component.ts`, `card.component.spec.ts` | `SdCardGroup<T>` owns `model` (initially null), `multiple`, `disabled`, `compareWith` (Object.is) and inherited `color` (primary) | User changes emit `onModelChange`, `onSdChange`, then native `onClick` with a 300ms leading throttle per card. Supplied models are controlled. Arrow navigation in a group of single options skips disabled cards and wraps. |
| `src/card.model.ts`, `card.format.ts`, `card.layouts.spec.ts` | Discriminated `SdCardContent`, `size`, `actions`, `onRetry` | Locale controls stat precision, compact words, percent and delta. Entity shows three meta entries at most. Entity sm hides meta, actions and badge. Option and file always use md. File labels include binary size. |
| `src/card.configuration.ts`, `card-actions.directive.ts` | React contexts `SD_CARD_LAYOUT`, `SD_CARD_CONFIGURATION` and `actions` node | Supply compact layout or number formatting through context. Actions appear outside links for file and md entity cards. Icons have the same names as in every other component, with those of [SdIconProvider](../../modules/icon/sd-icon.md). |

```tsx
import { SdCard, SdCardGroup } from '@sdcorejs/react/components/card';

<SdCardGroup<string> ariaLabel="Plan" onSdChange={console.log}>
  <SdCard value="free" content={{ layout: "option", data: { title: "Free" } }} />
  <SdCard value="pro" content={{ layout: "option", data: { title: "Pro" } }} />
</SdCardGroup>
```

A `link`, as text or as a list of segments, with its `queryParams` opens with the router of [SdNavigationProvider](../../core/README.md#navigation). Without one the browser loads the page. With a `target` such as `_blank` the browser opens the link. A `href` is always left to the browser. Angular router objects, router event timing and development warnings are outside this adapter. Supply explicit URLs for complex navigation. React renders state updates after event handlers.
