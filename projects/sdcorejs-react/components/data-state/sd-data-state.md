# data-state

Compared with [Angular v19 components/data-state](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/components/data-state). The files below are relative to that entry. Load the Core stylesheet once in the application.

| Angular evidence | React API | Behavior to check |
| --- | --- | --- |
| `src/data-state.component.ts` and template | `SdDataState` defaults to success and renders children directly | A `renderState` callback receives the typed `$implicit`, `state`, `retry` and `action` for loading, empty, error, forbidden and success. Offline and not-found always use built-in content. |
| `src/data-state.component.port.spec.ts` | `title`, `message`, `icon`, `compact`, `fullPage`, `retryLabel`, `actionLabel` | Nullish content uses localized defaults. Explicit empty title, message and icon hide them. Loading marks busy. Loading and empty announce politely. All error presentations alert. |
| `src/data-state.extra-states.spec.ts` | `retryable`, `onRetry`, `onAction` | Callbacks have no payload. Offline retry listens for one online event per retryable offline interval. Unmount removes the listener. Buttons never submit a form. |

```tsx
import { SdDataState } from '@sdcorejs/react/components/data-state';

<SdDataState state="offline" retryable onRetry={() => location.reload()} />
```

React render functions replace template directives. `icon` takes a Material or Lucide name. [SdIconProvider](../../modules/icon/sd-icon.md#provider) sets the icon set and the tile shape for the whole application.
