# SdInputColor

## Source contract

Compared with Angular `4aa403a16790db3d544f3b005d49a7f01788a25b`, `versions/v19/projects/sdcorejs-angular/forms/input-color/src/input-color.component.ts`, template and spec. The component and named pattern are verified for the behavior below.

| Angular behavior | React mapping | Check |
| --- | --- | --- |
| `sd-input-color`, `model` alias | Compose SdInput, placeholder #RRGGBB | Empty input emits null, parent changes stay silent |
| `SD_INPUT_COLOR_HEX_PATTERN` | Accept 3, 6 or 8 hexadecimal digits after # | Invalid swatch is transparent |
| Native picker | Expand shorthand, strip alpha, fallback black for invalid or missing values | Preserve raw valid text on the swatch |
| `clearable` false, required, readonly, disabled, viewed | Forward form registration and interaction, expose `openPicker` and `clear` | Inline remains editable unless disabled |
| Boolean attributes inherited from SdInput | Bare or empty flags are true. The string `false`, null and omitted flags are false. | The text editor, picker button, native color input and clear method agree on editability |
| Swatch style | Checkerboard on an empty or malformed value. Preserve a valid transparent color as an actual selection. | Empty and alpha zero differ |
| Registration | Forward name and form. Supply an empty name when omitted. | Unnamed colors never add a generated key to form.value |
| Public state | Read isViewed, isInline, hexPattern, pickerSafeValue and swatchColor from the ref | Reflect changes from the parent without triggering edits |
| Text, picker, clear | `onModelChange` before `onSdChange` | One notification pair per edit |

## User actions

The [component](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/input-color/src/input-color.component.ts), [suffix](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/input-color/src/input-color.component.html) and [swatch styles](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/input-color/src/input-color.component.scss) are the contract for the named pattern and color control.

| Action | Value and interaction |
| --- | --- |
| Type `#aBc` | Keep the case in the model. The ref exposes `#aaBBcc` for the picker. The browser can lowercase its native value. |
| Type `#11223300` | The last two digits set alpha to zero. The ref retains the whole swatch. The picker starts at `#112233` and a new choice commits six digits. |
| Open via keyboard, pointer or ref.openPicker() | Delegate to the native picker in the current user gesture. A readonly, disabled or static field cannot open it. |
| Erase the text or use the optional clear button | A changed value emits null. A required field blocks the button and ref.clear(event). The user can still empty the text and see the validation error. |
| Submit | Read form.value with an explicit name. The native picker is an unnamed proxy outside the tab order. |

## Usage

```tsx
import { SdInputColor } from '@sdcorejs/react/forms/input-color';
import { useState } from 'react';

function Accent() {
  const [color, setColor] = useState<string | null>('#1565C0');
  return <SdInputColor label="Accent" clearable model={color} onModelChange={setColor} />;
}
```

The native picker can only commit six-digit RGB. Alpha is preserved through text edits. The error and picker button use the active locale. OS picker presentation and browser-specific color handling remain unverified.

## Comparison scope

The [component tests](src/input-color.component.spec.tsx) cover the source pattern, valid alpha zero, invalid input, localizations, form cleanup, disabled and readonly owners, visible and hidden errors, picker delegation and event order. The public package exposes the same pattern and component at the root and through `@sdcorejs/react/forms/input-color`.

At 4aa403a, a separate Angular 19.2.21 TestBed mounted SdInputColor with the real SdInput, Material input and form connector. Labels, icons, inline and static display peers and translations were isolated. The React side mounted the built color component. The 570 comparisons covered 15 model values, 16 initial and clear configurations, and three configurations each for text edits and picker input. They compared ref state, swatch and proxy, names, registered values, callbacks and the standard input. The isolated inline peer had no text node. Inline text edits on the reference side used the wrapper handler. [Browser coverage](../../../../e2e/showcase.spec.ts) exercises actual inline editing in React.

The new ref flags and pattern, checkerboard class and unnamed registration now match in all 570 comparisons. A second pass applied 4,630 parent values without triggering edit notifications. It covered every three-digit RGB value, 256 six-digit and 256 alpha samples and additional boundary cases. The native proxy receives one activation through the visible button. Chromium tests intercept the delegated click and dispatch native input and change events. The system picker dialog and physical touch devices remain outside these checks.

The button name uses the active translation for choosing the field label. React shows the localized HEX error. The reference uses fixed Vietnamese text. A changed controlled value emits one model notification followed by one SD change. Reapplying an identical value is silent. A named form tracks picker edits as dirty.
