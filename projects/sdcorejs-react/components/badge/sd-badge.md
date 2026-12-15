# badge

Compared with [Angular v19 components/badge](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/components/badge). The files below are relative to that entry. Load the Core stylesheet once in the application.

| Angular evidence | React API | Behavior to check |
| --- | --- | --- |
| `src/badge.component.ts` and template | `SdBadge` defaults to icon, secondary and sm | Color flags win in primary, secondary, success, info, warning, error order. Dot hides text, pair shows label and title, tag and icon support descriptions. Numeric round and solid counts over 99 keep their real number accessible. |
| `src/badge-tooltip.component.spec.ts`, `badge-types.component.spec.ts` | `tooltip`, `pulse`, `onClick` | Explicit hint precedes dot title and truncated title. Interactive badges consume activation and deliver a native event. Other clicks bubble. |
| `src/badge.model.ts`, `badge-picker.constants.ts` | `SdBadgeData`, `SD_BADGE_TYPE_OPTIONS`, `SD_BADGE_ICON_PRESET` | Option objects omit display-only size and pulse. The picker supports six types and 23 default icons. |

```tsx
import { SdBadge } from '@sdcorejs/react/components/badge';

<SdBadge type="pair" label="SLA" title="4h" success />
<SdBadge type="round" title={120} tooltip="Unread" />
```

Ant Design handles tooltips and common glyphs. For other names, load a Material font in the application and pass its `fontSet`. Lucide registration and exact Material geometry remain open. See [picker](sd-badge-picker.md).
