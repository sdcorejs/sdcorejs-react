# SdLoadingService

```ts
import { SdLoadingService } from '@sdcorejs/react/services/loading'

const loading = new SdLoadingService()
try {
  await loading.run(async () => ['An'], '#results')
} finally {
  loading.destroy()
}
```

In React use `useSdLoading()` from `@sdcorejs/react/services` inside a provider. Call `run(task, selector)` for automatic cleanup or keep the ref from `start(selector)` and call `ref.close()` in a finally block. Each ref captures all matching hosts at start. Selectors default to body. Use a positioned host for a scoped overlay. Each host gets one overlay and `aria-busy` until its last owner releases it, even across providers. The overlay signals progress. Disable controls separately when interaction must be blocked.

`isLoading` returns the matching busy element, false for idle hosts or null for an unavailable target. `stop` first closes the oldest exact-selector start. Missing hosts and server rendering return closed refs. Compared with [Angular v19](../README.md), an optional document argument and explicit teardown replace dependency injection. Reduced motion disables the spinner animation. See [tests](loading.service.spec.ts).
