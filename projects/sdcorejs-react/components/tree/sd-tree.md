# SdTree

## P06-001 contract and dependencies

Compared with `sd-tree` in `versions/v19/projects/sdcorejs-angular/components/tree` at `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`. Both secondary entries resolve through `index.ts`. Source paths below are relative to Angular's `src/`.

| Source | React boundary and behavior | Checks or open work |
| --- | --- | --- |
| `tree.model.ts`, `tree.component.ts` | Direct inputs or grouped `option` with precedence for option values. Arrays or an async/sync root loader replace Angular signals. IDs are unique strings. | Static nodes own `children`, lazy nodes own `hasChildren` and a loader. Verify mixed shapes fail at compile time. |
| `tree.component.ts`, `tree.root-state.spec.ts` | Root loading, empty and generic failure. Retry the current source. Child loads deduplicate by ID, cache success and ignore stale completions. | `onLoadError({item?, error})` keeps exceptions out of rendered labels. |
| `tree.component.html`, `tree.component.spec.ts` | Selection defaults to hidden. `selectable` defaults to true. Single, disabled and cascade checks use node data. `selectedItems` can control state. | Option change callback then direct change callback, followed by option selection event then direct selection event. |
| `tree.component.ts`, `tree.navigation.spec.ts` | Levels start at zero. Static `defaultExpanded` defaults to false or expands levels below a supplied number. Explicit `expandedIds` wins. A node at `maxDepth` is a leaf. | Verify expand/collapse events and the keyboard. [Navigation](#navigation), [commands](#commands-and-actions) and reveal by path. |
| `tree.search.spec.ts`, `tree-item-def.directive.ts`, `tree.component.scss` | Search loaded labels with accent folding, or [on the server](#search). `itemTemplate` and `emptyTemplate` take a typed context. `showLines` defaults to false. | Matches are marked. Compared side by side. |

Public models are independent of the renderer. Tree state owns the root generation and child cache. Projection derives nodes and parent links, selection and expanded IDs. The component renders the open rows itself, as a flat list with the roles of a tree. Loaders belong to the caller.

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

For lazy data set `tree.loadType` to `'lazy'`, provide `tree.onExpandChildren(item)` and omit `children`. Mark leaves with `hasChildren: false`. Keep the source and loader stable to reuse loaded children. A new source or `ref.current?.reload()` drops the cache. Controlled values use `selectedItems` with `onSelectedItemsChange` and `expandedIds` with `onExpandedIdsChange`. 
### Navigation

```tsx
<SdTree option={option} navigation activeId={id} onActiveIdChange={open} />
```

With `navigation` a press on a row, or Enter, opens the item and highlights its row. Checkboxes still select. A new `activeId` reveals the item: its parents open and the row scrolls into view. Items that are not loaded need `tree.onResolvePath(id, signal)`, which returns the ids of the parents from the root down. `onActivate` also runs for the item that is already open. Without `activeId` the tree keeps its own.

Give the tree a name with `aria-label`, for example "Phòng ban". A screen reader reads it when the focus enters.

One row takes the focus. Up, Down, Home and End move it, Right opens a row or goes to its first child, Left closes it or goes to its parent. Space selects. Shift+F10 or the context menu key opens the menu of the row.

### Search

Connect a search field to `ref.current?.filter(text)`. Null or an empty text brings the tree back as it was. The tree searches the loaded labels, without regard to accents, and marks the matches. With `tree.onSearch(text, signal)` a lazy tree asks the server instead, 300 ms after the last change. Each result is the path from the root to a match. `onSearchPendingChange` tells when such a search runs. `emptyTemplate({ searching, text })` replaces the message of a tree without rows.

### Commands and actions

```tsx
commands: [{ key: 'rename', title: 'Rename', icon: 'edit', click: rename }],
selector: { visible: true, actions: [{ title: 'Download', icon: 'download', click: download }] },
```

`commands` make a menu at the end of each row. It shows while the pointer or the focus is on the row, and always on a touch screen. `title`, `icon`, `disabled` and `hidden` can be functions of the item. `selector.actions` show in a bar at the end of the tree while something is selected. `selector.message` replaces the count in it.

An item can have an `icon`, a `count` and `expanded`. Branches default to a folder. `tree.indentSize` is the indent of a level in px.

### Ref

`SdTreeRef` has `filter`, `clearSelection`, `reload`, `retry`, `reveal(id)`, `expand(id)`, `collapse(id)`, `reloadNode(id)` and `focusNode(id)`. `reveal` and `expand` resolve to `false` when the item cannot be found or a read fails.

### Differences from Angular `085d4788d`

- A press on a row without `navigation` selects its item, when the tree has a selection. Angular does nothing.
- `emptyTemplate` and `itemTemplate` are functions instead of `sdTreeEmptyDef` and `sdTreeItemDef`. The deprecated `selectionActionViews` and `errorMessage` are not ported.
- Default icons are Lucide.
- During a search in a static tree, a parent with visible children is announced as open. Angular announces it as closed.
- `onSearch` gets the text without the spaces around it.
- Only loaded descendants take part in `cascade: 'descendants'`, as in Angular.

Set `selectionCounts` to show how many of its loaded descendants are selected beside a partly selected branch, such as `1/2`. It defaults to false. Angular has no counterpart.

See `src/tree.types.spec.ts`, `src/tree.component.spec.tsx` and `src/tree.navigation.spec.tsx` for executable examples.
