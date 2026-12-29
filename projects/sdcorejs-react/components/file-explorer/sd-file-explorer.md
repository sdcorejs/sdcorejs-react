# SdFileExplorer

Folders and files of any storage in one element: a folder tree, a list or a grid, search, a preview beside the files,
upload, download, share links and moving. Import it from `@sdcorejs/react/components/file-explorer`.

Every read and write goes through your callbacks. A callback that is missing leaves its buttons out.

```tsx
const option: SdFileExplorerOption<Doc> = {
  title: 'Documents',
  list: ({ parentId, signal }) => api.children(parentId, { signal }),
  search: ({ parentId, keyword, signal }) => api.search(parentId, keyword, { signal }),
  preview: ({ item, signal }) => api.content(item.id, { signal }),
  download: ({ item, signal, progress }) => api.content(item.id, { signal, progress }),
  upload: ({ file, parentId, signal, progress }) => api.send(parentId, file, { signal, progress }),
  createFolder: ({ parentId, name }) => api.createFolder(parentId, name),
  share: ({ item }) => api.shareLink(item.id),
};

<div style={{ height: 640 }}>
  <SdFileExplorer option={option} onOpen={({ item }) => track(item.id)} />
</div>;
```

Give the parent a height. The explorer takes all of it, and at least 480 pixels. Below 800 pixels of its own width the
tree becomes a panel behind a menu button, and the actions of an item, moving too, are in a drawer.

An item has `id`, `parentId` (`null` in the root folder), `name` and `kind` (`'folder'` or `'file'`). It can have
`mimeType`, `size` in bytes, `modifiedAt`, `thumbnailUrl`, `hasChildren` (`false` for a folder without folders) and your
own `data`. Folders come first. Apart from that the order is the one you return.

## Props

| Prop      | Meaning                                                                                              |
| --------- | ---------------------------------------------------------------------------------------------------- |
| `option`  | The callbacks and settings below.                                                                    |
| `columns` | More columns of the list: `{ id, title, width, render({ item, data, index }) }`.                     |
| `onOpen`  | A user opened a file: `{ item, path }`. Folders open without it.                                     |
| `ref`     | `transfers`, `reload()`, `moveFiles(files, folder)`, `cancelMove()` and `retryMoveRefresh()`.        |

The functions of `option` can be new ones after every render. To show another storage, give the explorer another React
`key`, so that it starts again from the root folder.

## Callbacks

| Callback                                      | Returns                                                                                  |
| --------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `list({ parentId, signal })`                  | The files and folders in a folder. Asked once for each folder, until something changes.  |
| `search({ parentId, keyword, signal })`       | Files and folders, 300 ms after the last key. Without it the names on show are searched. |
| `preview({ item, signal })`                   | An address or a `Blob` of an image, a PDF file or a video. Other files are not asked for. |
| `download({ item, signal, progress })`        | A `Blob` to save, or nothing after you handed the file to the browser yourself.          |
| `share({ item, signal })`                     | The address to share. The user copies it from a dialog.                                  |
| `upload({ file, parentId, signal, progress })` | Anything. Three files at a time. The folder is listed again afterwards.                  |
| `createFolder({ parentId, name })`            | Anything. The dialog stays open with your message when it fails.                         |
| `move.onMove({ items, targetFolder, source })` | `false` when nothing moved. See below.                                                   |

Each callback may return a promise. The message of an error that you throw is shown to the user. `signal` tells you that
nobody waits for the answer any more. Call `progress(loaded, total)` to move the bar of a transfer.

To forbid an action for some items, write it as a group in `capabilities` with a rule. The rule is asked again right
before the action runs.

```tsx
capabilities: {
  download: { onDownload: download, downloadable: (item) => !!item.data?.canRead },
  upload: { onUpload: send, uploadable: ({ parentId }) => parentId !== null },
}
```

The groups are `share`, `download`, `preview`, `upload` and `createFolder`. `dataSource: { onList, onSearch }` is another
way to write `list` and `search`.

## Settings

| Setting                | Default       | Meaning                                                      |
| ---------------------- | ------------- | ------------------------------------------------------------ |
| `title`, `description` | –             | The heading. The description needs a title.                  |
| `rootLabel`            | `'All files'` | The name of the root folder.                                 |
| `defaultView`          | `'list'`      | Or `'grid'`. The user can change it.                         |
| `selector`             | –             | Lets users select files. See below.                          |
| `fileCommands`         | –             | Actions on a file. They take the place of share and download. |
| `folderCommands`       | –             | Actions on a folder, also in the tree.                       |
| `autoId`               | –             | Ids for end-to-end tests.                                    |

## Selection and actions

`selector: {}` adds a checkbox to each file, and a bar with share, download and move as far as the callbacks are there.
`selector.actions` are your own actions on the selected files. The bar stands below the files, so the first tick does not
move the row under the mouse.

```tsx
selector: {
  disabled: (file) => !!file.data?.locked,
  actions: [
    { title: 'Approve', prefixIcon: 'check', onClick: (files) => approve(files) },
    {
      title: 'More',
      children: [{ title: 'Delete', color: 'error', onClick: (files) => confirmDelete(files) }],
    },
  ],
}
```

An action has a `title` or a `tooltip`, `prefixIcon`, `suffixIcon`, `color`, `type`, and `hidden`, `disabled` and
`loading` as a value or a rule. With `children` it opens a menu. `fileCommands` and `folderCommands` have the same shape
and get one item. The explorer does not confirm, does not wait for your action and does not list again: call `reload()`
when your action changed something.

For a page that only picks files, set `mode: 'picker'` and use `onSelect(item, items)`, `onSelectAll(items)` and
`onClear()`. The selection ends when the user opens another folder, searches or reloads.

## Moving files

With `move` users drag the name of a file onto a folder, or press the move button and pick a folder. When the file is
selected, the whole selection moves.

```tsx
move: {
  movable: ({ items, targetFolder }) => !!targetFolder?.data?.canWrite,
  onMove: ({ items, targetFolder, signal }) => api.move(items.map(({ id }) => id), targetFolder?.id ?? null, { signal }),
}
```

Folders do not move. Afterwards the folders are listed again. If that fails, the explorer says so and offers to try the
list again. It never calls `onMove` twice.

## Transfers

Uploads and downloads show below the files with their progress. They can be cancelled, and started again after an error.
Read `ref.current.transfers` to warn a user who leaves the page.

## Keyboard

| Keys                 | Where          | What                                                                         |
| -------------------- | -------------- | ---------------------------------------------------------------------------- |
| `↑` `↓` `Home` `End` | Folder tree    | Go to another folder.                                                        |
| `→` `←`              | Folder tree    | Open and close a folder, or go to the first folder inside and the one above. |
| `Enter`, `Space`     | Tree and files | Open the folder or the file.                                                 |
| `Esc`                | Explorer       | Cancels a move, clears the search, or closes the preview or the tree.        |

## Look

It follows the theme. Set `--sd-file-explorer-accent`, `-accent-soft`, `-surface`, `-sidebar-bg`, `-muted-surface`,
`-preview-bg`, `-border`, `-text`, `-text-secondary`, `-success`, `-error`, `-radius` or `-scrim` on the explorer or above
it to change it.

## Differences from Angular

- `open` is `onOpen`. Column templates (`sdFileExplorerColumnDef`) are the `columns` prop, and `transfers` on the ref is
  a list instead of a signal.
- A new `list` function does not start over, because an option in a component is new after every render. Use `key`.
- The dialogs are `SdModal`: they cover the page, not only the explorer.
- Dragging also works on a page without HTTPS. Angular asks the browser for a random id that only secure pages have.
- The narrow layout starts below 800 px, in Angular below 720 px. Between the two a name went under its icon, and the
  rows were twice as high.
- The bar for the selected files stands below them. In Angular it is above, and the first tick moves the list down.
- After a user opens a folder, the focus stays in the list. In Angular it goes back to the top of the page.
- A narrow row has two lines for the name, and moving is in the drawer with the other actions. Angular keeps the button in
  the row. On a touch screen a name cannot be dragged, so that a long press scrolls or selects as usual.
- The empty cell above the buttons of the rows is not a column header.
- An icon can be a name or a React node.
