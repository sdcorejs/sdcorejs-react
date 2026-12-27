# inform

Compared with [Angular v19 components/inform](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/components/inform). The files below are relative to that entry. Load the Core stylesheet once in the application.

| Angular evidence | React API | Behavior to check |
| --- | --- | --- |
| `src/inform.component.ts`, `inform-tip.spec.ts` | `SdInform` defaults to primary, default type and live | Flags win in primary, secondary, info, success, warning, error order. Tip or live false gives a note. Warning and error otherwise alert. Remaining banners have status semantics. |
| `src/inform.component.html`, `inform-content.spec.ts` | `children`, `action`, `actionLabel`, `closable`, `onClosed`, `onAction` | Children replace title, description and actions. An action node overrides the label. Built-in action and close stop propagation and emit native events. Close dismisses until remount. |
| `src/inform.component.spec.ts` | `lineClamp` | Positive limits show a localized toggle on overflow greater than 1px. Expansion and resize update the control. |

```tsx
import { SdInform } from '@sdcorejs/react/components/inform';

<SdInform warning title="Offline" description="Changes are stored locally." closable />
```

An action node replaces the Angular directive. `icon` takes a Material or Lucide name, and `fontSet` names a Material font the application loads. [SdIconProvider](../../modules/icon/sd-icon.md#provider) sets the icon set for the whole application. The banner draws no tile, so `iconShape` only marks the element.
