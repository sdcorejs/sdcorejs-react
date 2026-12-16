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

Focusing the editor or a chip expands the list. Tab to the overflow button and press Enter to expand it. On an empty draft Backspace or ArrowLeft focuses the last item. Move between items with arrow keys and press Delete or Backspace to remove. The ref exposes formControl, focus, add, remove and clear. A custom `renderView` receives the selected values.

## Compatibility

Reviewed the [Angular v19 source](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/chip). React uses a native input and buttons with focus managed inside the field. An empty or missing list renders as an empty editor. Static text includes repeated entries and uses `--` for empty strings. The preview mounts the editor and focuses it in the same layout pass. Moving among chips keeps it open. Leaving the whole field restores the preview and keeps any refused draft for the next attempt. See the [tests](src/chip.component.spec.tsx), `/#chip` and the [training form](../../../../docs/architecture/training-form.md).

## Submitted values and displayed chips

At [Angular v19 4aa403a](https://github.com/sdcorejs/sdcorejs-angular/tree/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/chip/src), `chips()` filters and deduplicates values for display. The form and `#currentValues()` retain the source array. The following rules preserve that distinction in React.

| Operation | Stored data | Visible output |
| --- | --- | --- |
| Receive a list | Preserve the exact order, repeated keys, empty strings and numeric types. A missing list becomes an empty array. | Show the first instance of each nonempty key. Numeric zero remains visible. |
| Read or validate | Count the complete list for form rules, `data-count` and JSON `data-value`. | Use the unique chip count in the visible counter and for the single-entry limit. A paste checks the length of the growing stored list. |
| Enter or paste | Compare new values by text against the original list. Add to a new array once per edit. | A refused draft has its own message and stays available to edit. It does not invalidate an already valid submitted list. |
| Remove or clear | Remove every copy of the exact selected key. Clear retains every protected entry, including repetitions. | Restore focus to the editor. Repeated attempts to remove a locked chip are announced. |
| Fold | Keep the full value. | Keyboard focus on the count button preserves it. Activate the button to move focus to the editor and expand the list. |

For `autoId="topics"`, the editor uses `forms-chip-topics`. The overflow and clear actions append `-more` and `-clear`. The editor also exposes `data-disabled`, `data-required`, `data-empty` and the form's `data-error-message`.

## Insertion checks

An isolated harness transpiled the v19 `chips`, `full`, `onPaste`, `#commitText`, `#currentValues`, `#normalise` and `#refusal` implementations and their separator helpers. It supplied state readers, an empty translation catalog and event collectors. The harness compared seven initial lists, five limits, four separator sets, three transforms, two validators and twelve input operations against the React insertion adapter. All 7,350 processed inputs agreed on resulting lists, edit count, retained text, refusal and the original key to highlight. In 2,730 other cases both paths left single-value paste to the browser. This comparison excludes presentation, translations and focus timing.

If both 0 and "0" are present, entering 0 highlights the first matching key for 1.4 seconds without changing either value. Repeated locked actions refresh the live message. The [interaction tests](src/chip.component.spec.tsx) check the timer, announcements and form registration. The [browser suite](../../../../e2e/showcase.spec.ts) exercises the imported class code example on `/#chip`. Five incoming rows produce three distinct chips. Clearing leaves both protected rows intact.

## Labels and editing templates

The [v19 template](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/chip/src/chip.component.html) and its A7 keyboard tests define these behaviors.

| Angular source | React contract |
| --- | --- |
| `sdViewDef` in edit mode | `renderPreview(items)` receives the full submitted list. Return named, noninteractive content for the native button. Click, Enter, Space or `ref.focus()` mounts and focuses the input. A disabled field prevents activation. |
| `sdValue` or `sdViewDef` in viewed mode | The existing `renderView` receives distinct chips. It takes precedence over `renderPreview`, then the default text and optional safe hyperlink. Custom content owns its links. |
| `sdLabel` or `sdLabelDef` | `renderLabel(label)` replaces a top or viewed label. Return noninteractive text or inline markup for the top label. Floating labels keep the original string. |
| `mat-label` | The default label floats on focus, a nonempty draft or displayed values. Set `floatLabel="always"` to raise it even when empty. Set `labelPlacement="top"` for a separate linked label. |
| `truncatedChips` | Measure overflow in the browser. Only clipped text gets a tooltip. The chip's accessible name always contains the complete text. |

## Input attributes and sizing

| Reference | Contract |
| --- | --- |
| v19 boolean attributes on disabled, required, clearable, hideInlineError, addable and addOnBlur | Empty string and `"true"` enable the option. Null, false and `"false"` turn it off. Omitted addable and addOnBlur default to true. Other flags default to false. |
| Nullable values | Missing size defaults to md. A null removal policy allows removal. A null limit uses its legacy fallback. |
| A5 and A8 validation | Touched controls and refused drafts connect the error to the input. Hidden errors retain a visible error indicator and accessible text. |
| [C1–C4 scale](https://github.com/sdcorejs/sdcorejs-angular/blob/4aa403a16790db3d544f3b005d49a7f01788a25b/versions/v19/projects/sdcorejs-angular/forms/chip/src/chip.visual.spec.ts) | Desktop sm, md and lg fields are 32, 40 and 48 px high on one line. Chip heights are 20, 24 and 28 px. Text sizes are 12, 13 and 14 px. Clear targets are 24, 28 and 32 px. Coarse pointers get larger targets. |

## Reference checks

An isolated Angular 19.2.21 TestBed loaded the pinned component, template, control connector, validation, data helpers and timers. It used simple peers for the icon, label, view and content directives, Vietnamese messages and disabled animation. The probe allowed nullable template inputs for Material's placeholder binding. It issued a touch and untouch before reading the Angular QA attributes. Static branches were checked for the absence of the editor. Equivalent React snapshots came from the built package.

All 1,800 combinations matched on the presence of the editor, disabled and readonly state, placeholder, visible chip text, overflow count, clear action identifier, size and input data attributes. The matrix crossed three view modes, six disabled values, five lists, four required values and five addable values. Size, folding and clearability varied across those cases. The separate Angular lifecycle probe verified registration, guarded removal, three ordered model and change pairs, parent reset, validation, rename and disposal. This exercise compares specific observable values. It does not compile or certify the upstream package.

The React ref exposes `inputId`, `autoId`, `isViewed`, `chips` and `formControl` alongside the editor methods. Access these snapshots through `ref.current` after a render. Call `form.markAllAsTouched()` when submitting. Angular component template handlers, Material controls and their timers are internal to that renderer. React uses the native input, form API and current layout instead. The legacy limit props carry TypeScript deprecation notices. Coarse pointer sizing is deliberate. The [browser cases](../../../../e2e/showcase.spec.ts) measure the default theme with desktop and touch viewports. The [unit cases](src/chip.component.spec.tsx) also check live language changes for all five supplied locales.

When an outside action takes focus, the field still commits on blur. To keep the action under the pointer, the editor waits until release or cancellation to restore a shorter custom preview. This also covers compatibility mouse events after a touch tap. Keyboard navigation restores the preview immediately.
