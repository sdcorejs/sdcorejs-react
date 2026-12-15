# SdChip

Use a controlled array of strings and numbers for editable topics, recipients or identifiers. Give the field a visible label or an accessible name.

```tsx
import { useState } from 'react';
import { SdChip, type SdChipValue } from '@sdcorejs/react/forms/chip';

export function Topics() {
  const [topics, setTopics] = useState<SdChipValue[]>(['Internal']);
  return <SdChip label="Topics" name="topics" model={topics}
    onModelChange={setTopics} maxCount={5} maxVisible={2}
    removable={topic => topic !== 'Internal'} clearable />;
}
```

## Editing

Enter and comma commit the draft by default. Set `separators` to choose other keys. Composition events leave unfinished input intact. With `addOnBlur` enabled, leaving the field commits valid text. Setting it to false discards uncommitted text. A pasted list splits on newlines, tabs and configured single characters. Single values keep the browser's paste behavior.

The default transform trims whitespace. Override `chipTransform` to convert input to a string or number, or return null to skip it. Equality during insertion uses the text representation, so typing 0 twice adds only one item even when the initial value was numeric. A `chipValidator` returns null on success or a message or translation key on refusal. Refused and excess items remain in the input. A batch emits one new array via `onModelChange`, then `onSdChange`, only if the list changes.

## Form behavior

Pass `name` and `form` to register the array. Use `required` for empty lists. Nonempty lists honor `minCount` and `maxCount` ahead of the legacy min and max inputs. Required fields hide the clear button. A boolean or predicate in `removable` controls individual removal and clear. Setting `addable` to false still allows removal. Disabled, readonly and viewed modes prevent edits.

Focus expands a folded list. On an empty draft Backspace or ArrowLeft focuses the last item. Move between items with arrow keys and press Delete or Backspace to remove. The ref exposes formControl, focus, add, remove and clear. A custom `renderView` receives the selected values.

## Compatibility

Reviewed the [Angular v19 source](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/forms/chip). React uses a native input and buttons with focus managed inside the field. It normalizes missing input to an empty array, drops exact duplicates from the displayed model and keeps a static label. Material-specific focus timing and floating-label behavior are still open. See the [tests](src/chip.component.spec.tsx), `/#chip` and the [training form](../../../../docs/architecture/training-form.md).
