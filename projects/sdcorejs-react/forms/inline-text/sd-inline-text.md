# SdInlineText

Edit a short value in the middle of a sentence, a chip or an inline form. The native text field grows with its contents up to 240 px. To register a form field with validation, use [SdInput](../input/sd-input.md) with viewed="inline". It uses this same editor.

```tsx
import { useState } from 'react';
import { SdInlineText } from '@sdcorejs/react/forms/inline-text';

export function City() {
  const [city, setCity] = useState('Hà Nội');
  return <SdInlineText aria-label="City" value={city} onValueChange={setCity}
    placeholder="City" minSize={4} clearable />;
}
```

## Ownership and behavior

| Setting | Result |
| --- | --- |
| value and onValueChange | The parent owns the string. Typing sends the native input value. Clearing sends an empty string followed by onCleared. Parent updates are silent. |
| control | An external owner can supply a snapshot with value, disabled, readonly and setValue. It takes precedence over value and onValueChange. Supply a new snapshot when the external value changes. |
| minSize, placeholder | Size follows the longer of minSize (default 2) and the current text length. An empty field uses the placeholder length. |
| chrome | standalone shows a subtle background. seamless integrates with a chip. Both show keyboard focus. |
| state | auto follows focus, active text and pending empty states. Explicit pending, active, focus and error states override it. |
| disabled, readonly, clearable | Only editable fields with a value expose the clear action. The standalone editor enables clearing by default. |
| autofocus, ref | autofocus applies on mount. The ref supports focus() and blur(). Supply aria-label or associate a label with id. |
| Events | onSdFocus, onSdBlur, onSdKeydown, onSdPaste, onSdCompositionStart and onSdCompositionEnd receive native events. Escape triggers onKeydownEscape before onSdKeydown. Enter triggers onKeyupEnter on keyup outside composition. |

## Reference verification

[Angular v19 forms/inline-text](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/forms/inline-text) defines ten public inputs and ten outputs. A temporary Angular 19.2.21 TestBed compiled the pinned component and HTML with ngc, the native forms module, a placeholder icon and the Angular FormControl type alias for the external control. The value-mode comparison used the original signals. It read input value, placeholder, size, disabled, automatic ID, clear presence, host state and both chrome classes against React server markup for all 1,200 combinations below.

- Five text values including accented text and a supplementary Unicode character
- All five states, both chrome variants, two placeholders and three minimum sizes
- Both values of disabled and clearable

The [interaction tests](src/inline-text.component.spec.tsx) record the resulting event order and also cover a React external owner, in-place edits, color selection, readonly and keyboard clear. The showcase route is `/#inline-text`.

React uses controlled props in place of Angular model signals and subscriptions. The clear button is translated and keyboard reachable. The editor suppresses Enter during IME composition, preserves focus after a clear and respects disabled on either owner. The comparison covers state and DOM behavior. It excludes pixel rendering, icons and Angular subscription mechanics.
