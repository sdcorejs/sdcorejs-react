# SdTaskService

Follow jobs that run on the server. Each id has one connection, however many components show it.

```tsx
import { useSdServices, useSdTask } from '@sdcorejs/react/services';

const { task } = useSdServices();
useEffect(() => {
  const job = task.watch({
    id: 'export',
    source: {
      mode: 'poll',
      intervalMs: 2000,
      load: ({ signal }) => fetch('/jobs/export', { signal }).then((response) => response.json()),
      cancel: () => fetch('/jobs/export', { method: 'DELETE' }).then((response) => response.ok),
    },
  });
  return () => job.destroy();
}, [task]);

const job = useSdTask('export');
```

Show it with [SdJobProgress](../../components/job-progress/sd-job-progress.md), or read `job.state` yourself. `useSdTask` returns undefined until an owner watches the id.

## Sources

| Mode | Use |
| --- | --- |
| `poll` | Requests the state, then waits `intervalMs`. |
| `sse` | Reads server-sent events from `url`. Use `parse` for a message that is not an `SdTaskState`. |
| `manual` | The owner reports progress with `task.update(id, state)`. |

A failed request or a dropped stream reconnects with `retry`, by default three times with growing delays. `retry(id)` connects again and shows a failed or cancelled job as queued. It does not start the job on the server. Do that yourself first.

The connection stops when the job succeeds, fails or is cancelled, and when its last owner calls `destroy()`. Return false from `cancel` when the server refused.

## Contract

Source [Angular v19 services/task](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/services/task).

| Angular | React |
| --- | --- |
| `watch`, `get`, `update`, `cancel`, `retry` | Same methods. |
| `tasks` signal | `tasks` with `value` and `subscribe` |
| Separate `state`, `connection`, `error`, `subscriberCount`, `canCancel` and `canRetry` signals on a view | One snapshot in `view.value`, with `subscribe`. `useSdTask` reads it in a component. |
| `SD_TASK_EVENT_SOURCE_FACTORY`, `SD_TASK_RANDOM` | `createEventSource` and `random` in the `task` section of the provider configuration. |
| Teardown with the injector | `destroy()`. The provider calls it. |

## Status

Verified at `4aa403a1`. The [service tests](task.service.spec.ts) cover polling, streams, retries, cancellation and cleanup. The [same steps](../../../../scripts/parity/README.md#compare-side-by-side) gave the same result in Angular, apart from the [known differences](../../../../docs/parity/known-differences.md#found-side-by-side). The server of the comparison is a small local one.
