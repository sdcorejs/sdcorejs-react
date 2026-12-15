# avatar

Compared with [Angular v19 components/avatar](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/components/avatar). The files below are relative to that entry. Load the Core stylesheet once in the application.

| Angular evidence | React API | Behavior to check |
| --- | --- | --- |
| `src/avatar.component.ts`, `avatar.component.html` | `SdAvatar` requires a nullable `src`, defaults to 32px | Names yield first and last initials with deterministic colors. URL errors use `name`, then URL text. Empty input yields a question mark. A new source retries the image. |
| `src/avatar-status.component.spec.ts` | `status`, `statusLabel`, `statusPulse`, `tooltip` | Provide a status label for the dot and the image name. Explicit tooltip wins over the image name. |
| `src/avatar-group.component.ts` and template | `SdAvatarGroup` takes nullable `items`, `size`, `max` (4), `ariaLabel` and `onMoreClick` | A single extra person stays visible. The button emits a fresh array of hidden people when subscribed. Otherwise it opens a localized list with focus return on Escape. |

```tsx
import { SdAvatar, SdAvatarGroup } from '@sdcorejs/react/components/avatar';

<SdAvatar src="/me.png" name="Nguyễn Văn An" status="success" statusLabel="Online" />
<SdAvatarGroup items={[{src:"An"}, {src:"Bình"}, {src:"Chi"}]} max={1} />
```

The browser handles image loading. Ant Design supplies the tooltip and popover. React owns focus and dismissal. Avatar colors accept CSS token overrides. CDK overlay coordinates and Angular dev diagnostics are outside this adapter.
