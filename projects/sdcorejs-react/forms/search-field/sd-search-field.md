# SdSearchField

Use a controlled string for a table filter or a search inside a selection panel. Try `/#search-field`, the text filter in `/#table` and the dialog in `/#tree-select`.

```tsx
import { useState } from 'react';
import { SdSearchField } from '@sdcorejs/react/forms/search-field';

export function FindTeam() {
  const [query, setQuery] = useState('');
  return <SdSearchField ariaLabel="Find a team" placeholder="Find a team"
    model={query} onModelChange={setQuery} size="sm"
    clearable onCleared={() => setQuery('')} autoId="teams" />;
}
```

## Controlled behavior

- The caller owns search timing and the query. onModelChange receives the untrimmed string. Pass onKeyDown to handle shortcuts. The native input ref supports focus and selection. The field does not register with a form.
- The clear button appears for a nonempty query when clearable is enabled. Whitespace counts. Clicking emits onCleared. The value stays unchanged until the owner provides a replacement. The focus returns to the input. Angular loses it with the button. The button uses clearLabel or the localized clear action. With autoId set to teams, its data-autoid is teams-clear.
- The icon and padding move focus to the input. The optional end node and clear button handle their own interactions. The tab order follows the input, clear button when present and interactive end content. The disabled prop applies to the input and clear button. The caller controls any actions inside end.
- Medium, small and extra-small heights default to 32, 24 and 24 CSS pixels. Extra-small uses tighter padding and a smaller icon. On coarse pointers the field has a minimum height of 44 pixels. The clear button uses a 40-pixel hit area there. A local --sd-search-field-clear-size override takes precedence.

## Angular comparison

Reviewed the [v19 internal search field](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/forms/directives/src) at 81176b46. Angular projects an input and reads its value and disabled state through a directive. React owns the native input and accepts model, disabled, ariaLabel and end. React exposes the reusable field under a dedicated entry point. No projection directive is required.

An isolated Angular 19.2.21 TestBed compiled the pinned class, input directive and HTML. The harness supplied a decorative icon and a translation pipe for the Vietnamese clear label. React server markup and the Angular host matched for 360 combinations of five queries, two disabled states, three sizes, clearable on and off, three clear labels and two automation identifiers. The comparison checked the query, input name, disabled state, size category, button count, clear label and automation identifier. The reference click test retained the original value, emitted once and handled icon focus. The size alias passed a separate bidirectional TypeScript assignability check against the installed utility Size type.

The [interaction tests](src/search-field.component.spec.tsx) cover parent changes, conditional clear, keyboard behavior, language, ref and end actions. The [browser cases](../../../../e2e/showcase.spec.ts) check physical sizes, focus and clear at desktop and touch viewports, including usage in table and tree filters. This scope excludes Material-specific selectors and pixel-level visual identity.
