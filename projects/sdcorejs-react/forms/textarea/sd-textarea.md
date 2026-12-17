# SdTextarea

## Source contract

Compared with Angular `4aa403a16790db3d544f3b005d49a7f01788a25b` in `versions/v19/projects/sdcorejs-angular/forms/textarea/src/textarea.component.{ts,html,spec.ts}`. Status is partial.

| Angular behavior | React mapping | Check |
| --- | --- | --- |
| `sd-textarea`, `model` alias | Controlled string, nullish displayed as empty | External changes stay silent |
| Edits and blur | `onModelChange` then `onSdChange`, trim outside whitespace on blur | Keep line breaks inside |
| `rows` 5, `autoHeight` false | Ant Input.TextArea with optional autoSize | Counter measures UTF-16 length |
| Positive `minlength`, `maxlength`, `pattern` | Validate nonempty strings without truncating | Error replaces hint on touch |
| Registration, viewed, disabled | Shared form hook, static or inline rendering | Reset interaction state without changing model |

```tsx
import { SdTextarea } from '@sdcorejs/react/forms/textarea';
import { useState } from 'react';

function Notes() {
  const [text, setText] = useState('');
  return <SdTextarea label="Notes" model={text} onModelChange={setText}
    autoHeight maxlength={500} helperText="Include any access requirements." />;
}
```

Use a ref for focus, blur, inline editing, form state and length checks. Ant owns auto-sizing. The React editor accepts strings, a suffix node and a label. Angular template directives and Material positioning are outside this adapter.

## Source review

Compared property by property with Angular `4aa403a16790db3d544f3b005d49a7f01788a25b` on 2026-12-17. `disabled`, `readonly`, `required`, `autoHeight` and `hideInlineError` accept an empty string and text such as `"false"`, like an HTML attribute.

The [attribute contract tests](../models/src/field-contract.spec.tsx) cover these points. The control has not been run side by side with Angular at this revision.
