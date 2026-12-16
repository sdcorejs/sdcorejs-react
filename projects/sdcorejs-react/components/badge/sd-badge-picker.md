# SdBadgePicker

The [badge entry](sd-badge.md) pins the Angular revision. The picker shares its types and colors.

| Angular evidence | React API | Behavior to check |
| --- | --- | --- |
| `src/badge-picker.component.ts` | Controlled `type`, `color`, `icon` with matching change callbacks | A missing type means null. The initial draft is round, secondary and no icon. Only changed models emit before `onSdChange({type,color,icon})`. Supply all three values to control the selection, or omit them for local state. |
| `src/badge-picker.component.html` and spec | `types`, `colors`, `icons`, `previewTitle`, `previewDescription` | Empty types and colors use defaults. Empty icons remove presets. Dot and pair retain the hidden icon. Arrows move focus, Enter or Space selects. Done, outside activation and leaving by Tab commit. Escape cancels. |
| `src/badge-picker.component.spec.ts` | `form`, `name`, `required`, `validator`, `disabled`, `viewed`, `inlineError` | Closing touches the control. Changes mark it dirty. Disabled or viewed controls block editing. Validation follows `useSdFormControl`. |

```tsx
import { SdBadgePicker } from '@sdcorejs/react/components/badge';

<SdBadgePicker label="Style" required previewTitle="Ready" onSdChange={console.log} />
```

The picker opens under its trigger with a live preview, style and color rows and a searchable icon grid. Cancel and Escape discard the draft. Done, an outside click and leaving by Tab commit it.

React props replace imperative Angular form writes. A native trigger and radio buttons replace the internal Material directive. A separate label focuses the trigger. The placeholder stays visible while empty. The parent owns programmatic form writes.
