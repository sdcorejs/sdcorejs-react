# SdJobProgress

Show the progress of a job that runs on the server.

```tsx
import { SdJobProgress } from '@sdcorejs/react/components/job-progress';
import { useSdServices } from '@sdcorejs/react/services';

const { task } = useSdServices();
useEffect(() => {
  const job = task.watch({ id: 'export', source: { mode: 'poll', load: loadExport } });
  return () => job.destroy();
}, [task]);

<SdJobProgress taskId="export" mode="details" />;
```

`taskId` follows a job of the [task service](../../services/task/sd-task.md). Pass `state` instead when the owner already has the progress. Then do the work in `onSdCancel` and `onSdRetry`.

Leave `progress` out of the state when the amount of work is unknown. The bar then moves without a percentage. The modes are `bar`, `compact` for a list row and `details` with the message.

Cancel shows while the job is queued or running. Retry shows after it failed or was cancelled, and after the connection was lost. `showActions={false}` hides both.

## Contract

Source [Angular v19 job-progress](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/components/job-progress).

| Angular | React |
| --- | --- |
| `taskId`, `state`, `mode`, `title`, `message`, `showActions` | Same names. |
| `(sdCancel)`, `(sdRetry)` | `onSdCancel`, `onSdRetry` |
| `SdTaskService` from Angular injection | The service of the nearest `SdServicesProvider`. |

## Status

Partial. The public contract was compared with the source above, and the [component tests](src/job-progress.component.spec.tsx) and the [browser checks](../../../../e2e/structure.spec.ts) cover the behavior. It has not been run side by side with the Angular component. Firefox, Safari, phones and screen readers have not been tested.
