# SdTree

## P06-001 contract and dependencies

Compared with `sd-tree` in `versions/v19/projects/sdcorejs-angular/components/tree` at `81176b46ae4ce4642163adc8b62b9a67483c4be8`. Both secondary entries resolve through `index.ts`. Status is partial. Source paths below are relative to Angular's `src/`.

| Source | React boundary and behavior | Checks or open work |
| --- | --- | --- |
| `tree.model.ts`, `tree.component.ts` | Direct inputs or grouped `option` with precedence for option values. Arrays or an async/sync root loader replace Angular signals. IDs are unique strings. | Static nodes own `children`, lazy nodes own `hasChildren` and a loader. Verify mixed shapes fail at compile time. |
| `tree.component.ts`, `tree.root-state.spec.ts` | Root loading, empty and generic failure. Retry the current source. Child loads deduplicate by ID, cache success and ignore stale completions. | `onLoadError({item?, error})` keeps exceptions out of rendered labels. |
| `tree.component.html`, `tree.component.spec.ts` | Selection defaults to hidden. `selectable` defaults to true. Single, disabled and cascade checks use node data. `selectedItems` can control state. | Option change callback then direct change callback, followed by option selection event then direct selection event. |
| `tree.component.ts`, `tree.navigation.spec.ts` | Levels start at zero. Static `defaultExpanded` defaults to false or expands levels below a supplied number. Explicit `expandedIds` wins. A node at `maxDepth` is a leaf. | Verify expand/collapse events and keyboard navigation. Separate active navigation, menu commands and reveal by path remain open. |
| `tree.search.spec.ts`, `tree-item-def.directive.ts`, `tree.component.scss` | Search loaded labels with accent folding. `itemTemplate` takes a typed context. `showLines` defaults to false. | Server path search, highlight fragments, selection actions and exact visual parity remain open. |

Public models are independent of the renderer. Tree state owns the root generation and child cache. Projection derives nodes and parent links, selection and expanded IDs. The Ant Design 6 adapter receives a filtered view. Loaders belong to the caller.

## Use

```tsx
import { SdTree, type SdTreeComponentOption } from '@sdcorejs/react/components/tree';

type Folder = { id: string };
const option: SdTreeComponentOption<Folder> = {
  tree: { loadType: 'static', defaultExpanded: 1 },
  selector: { visible: true, cascade: 'descendants' },
  items: [
    {
      id: 'team', data: { id: 'team' }, label: 'Team',
      children: [{ id: 'plans', data: { id: 'plans' }, label: 'Plans' }],
    },
  ],
};
export function Folders() {
  return <SdTree option={option} autoId="folders" />;
}
```

For lazy data set `tree.loadType` to `'lazy'`, provide `tree.onExpandChildren(item)` and omit `children`. Mark leaves with `hasChildren: false`. Keep the source and loader stable to reuse loaded children. A new source or `ref.current?.reload()` drops the cache. Controlled values use `selectedItems` with `onSelectedItemsChange` and `expandedIds` with `onExpandedIdsChange`. Connect a search control to `ref.current?.filter(text)` using `SdTreeRef`. Passing null clears filtering. The ref also exposes `clearSelection()`.

### Current differences

The adapter uses Ant Tree focus and expansion, with radio controls for single selection. Client filtering uses `StringUtilities.aliasIncludes` on loaded labels, including its punctuation folding. It reveals matching paths during search. Root errors have a generic retry action and branch failures can retry in place. Only loaded descendants participate in cascade selection. Remote search, command menus, icons, navigation mode, imperative reveal, indentation settings, selection bar and additional ref methods are open.

Set `selectionCounts` to show how many of its loaded descendants are selected beside a partly selected branch, such as `1/2`. It defaults to false. Angular has no counterpart.

See `src/tree.types.spec.ts` and `src/tree.component.spec.tsx` for model and interaction coverage.
