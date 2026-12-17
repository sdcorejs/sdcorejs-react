# SdTreeSelect

Select stable keys from a hierarchy without changing the saved field until the user applies a selection. The component and [SdTree](../../components/tree/sd-tree.md) share their data loader, selection behavior and tree presentation.

```tsx
import { useState } from 'react';
import { SdTreeSelect, type SdTreeSelectModel } from '@sdcorejs/react/forms/tree-select';

type Team = { code: number; name: string };
const teams = [
  { id: 'root', label: 'Sales', expanded: true, data: { code: 0, name: 'Sales' },
    children: [{ id: 'east', label: 'East', data: { code: 1, name: 'East' } }] }
];

export function Teams() {
  const [value, setValue] = useState<SdTreeSelectModel<number>>([1]);
  return <SdTreeSelect<Team, number> name="teams" label="Teams"
    items={teams} valueField="code" displayField="name"
    multiple cascade="descendants" model={value} onModelChange={setValue} />;
}
```

## Selection behavior

| Input or event | Behavior |
| --- | --- |
| model | A single key or an array in multiple mode. Empty values normalize to no keys. A key of zero remains valid. The field registers the public model with useSdForm. |
| keySelector and displayWith | Override valueField and displayField respectively. Field paths support nested objects. Without a field the item itself is used. Keys must be unique under compareWith, which defaults to Object.is. |
| items and tree | Supply static entries or an asynchronous root loader. Use a lazy tree with onExpandChildren for separate branches. Stable loader identities keep loaded branches available. Errors reach onLoadError. Retry a failed branch through the tree or reload the root with ref.retry(). |
| multiple and cascade | Independent selection is the default. Descendant selection follows loaded children and skips disabled nodes. Keys whose data is unavailable remain in the draft when another loaded row changes. |
| open and cancel | Click, Space or Enter opens a panel under the field. With `multiple`, the field shows the first two labels as chips and counts the rest, and each branch counts its selected children. An outside click discards the draft without moving focus. Search filters the displayed tree. Escape and Cancel discard the draft. Closing restores trigger focus. A parent change to the keys or selection mode also dismisses an obsolete draft. |
| Apply and Clear | A changed selection calls onModelChange followed by onSdChange. Clearing sends null in single mode or an empty array in multiple mode. Required fields hide the clear button. |
| renderNode | Receives the typed tree item context, including selected, loading, level, select, toggle and retry. A button in a custom title handles its action without toggling the checkbox through event bubbling. |

A ref exposes formControl, focus, open, cancel, applySelection, clear, filter, retry, keyOf and displayEntity. Provide a meaningful label or ariaLabel. Use `/#tree-select` to try searching and canceling. The [training schedule](../../../../docs/architecture/training-form.md) shows a real form submission.

## Compatibility

Reviewed [Angular v19 tree-select](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/forms/tree-select), its template, component spec, tree and modal dependencies. React uses a render function in place of the template directive. The trigger uses an Ant Design read-only input with combobox semantics. React suppresses identical writes and drops obsolete drafts. Unknown keys display their string representations until loaded. Complete parity of the picker, custom content and nested lazy policies is still under review.

The normalization helper was checked against the pinned function extracted from the TypeScript source. The comparison covered 288 cases across single and multiple modes, scalars, missing values and arrays with mixed keys. The [interaction tests](src/tree-select.component.spec.tsx) cover registration, disabled descendants, custom rendering, errors and retries, draft replacement and both selection modes.

## Source review

Compared property by property with Angular `4aa403a16790db3d544f3b005d49a7f01788a25b` on 2026-12-17. Boolean properties accept an empty string and text such as `"false"`, like an HTML attribute. The automation id is `forms-tree-select-<autoId>`. The search field and the two buttons of the panel derive theirs from the same value.

The [attribute contract tests](../models/src/field-contract.spec.tsx) cover these points. The control has not been run side by side with Angular at this revision.
