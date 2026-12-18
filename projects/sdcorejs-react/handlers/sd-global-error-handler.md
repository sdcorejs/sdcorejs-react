# SdGlobalErrorHandler

The last stop for errors that no code handled.

```tsx
import { useSdGlobalErrorHandler } from '@sdcorejs/react/handlers';

function App() {
  useSdGlobalErrorHandler();
  return <Pages />;
}
```

Call the hook once, inside `SdCoreProvider`. It handles uncaught errors and rejected promises of the page until the component leaves. React reports an error without an error boundary to the page, so it arrives here as well.

Outside React, use the class. `handleError` also fits the options of `createRoot`, for example to see the errors an error boundary caught.

```tsx
const handler = new SdGlobalErrorHandler();
const stop = handler.listen();
createRoot(root, { onCaughtError: handler.handleError });
```

| Error | Result |
| --- | --- |
| A script file of the previous build is gone after a deployment | The user is asked to reload the page. After they agree, no further question appears. |
| Any other error | `console.error('Application error:', error)`, once |

The class speaks Vietnamese unless you pass a translator, for example `t` of `useSdI18n`. The hook uses the language of the page. Nothing is sent to a server. Wrap `handleError` to report errors to your own service.

## Contract

Source [Angular v19 handlers](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/handlers).

| Angular | React |
| --- | --- |
| `{ provide: ErrorHandler, useClass: SdGlobalErrorHandler }` | `useSdGlobalErrorHandler()` |
| `handleError(error)` | Same method |
| Zone.js reports rejected promises | `listen()` or the hook listens to the page |

## Status

Verified at `4aa403a1`. The [tests](src/global-error.handler.spec.tsx) cover the messages, one reload and the page listeners. The [same steps](../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../docs/parity/known-differences.md#found-side-by-side). A real deployment has not been tested.
