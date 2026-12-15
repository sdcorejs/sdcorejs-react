# SdInputColor

## Source contract

Compared with Angular `81176b46ae4ce4642163adc8b62b9a67483c4be8`, `versions/v19/projects/sdcorejs-angular/forms/input-color/src/input-color.component.ts`, template and spec. Status is partial.

| Angular behavior | React mapping | Check |
| --- | --- | --- |
| `sd-input-color`, `model` alias | Compose SdInput, placeholder #RRGGBB | Empty input emits null, parent changes stay silent |
| `SD_INPUT_COLOR_HEX_PATTERN` | Accept 3, 6 or 8 hexadecimal digits after # | Invalid swatch is transparent |
| Native picker | Expand shorthand, strip alpha, fallback black for invalid or missing values | Preserve raw valid text on the swatch |
| `clearable` false, required, readonly, disabled, viewed | Forward form registration and interaction, expose `openPicker` and `clear` | Inline remains editable unless disabled |
| Text, picker, clear | `onModelChange` before `onSdChange` | One notification pair per edit |

```tsx
import { SdInputColor } from '@sdcorejs/react/forms/input-color';
import { useState } from 'react';

function Accent() {
  const [color, setColor] = useState<string | null>('#1565C0');
  return <SdInputColor label="Accent" clearable model={color} onModelChange={setColor} />;
}
```

The native picker can only commit six-digit RGB. Alpha is preserved through text edits. The error and picker button use the active locale. OS picker presentation and browser-specific color handling remain unverified.
