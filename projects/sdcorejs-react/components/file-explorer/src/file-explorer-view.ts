// Adapted from SDCoreJS Angular v19 at 085d4788d (components/file-explorer/src/file-explorer.component.ts), MIT.
// What the explorer shows, worked out from its state and the option.
import { canAct, shownActions } from './file-explorer-actions.js';
import type {
  SdFileExplorerCapabilities,
  SdFileExplorerCommand,
  SdFileExplorerConfig,
  SdFileExplorerItem,
  SdFileExplorerOption,
  SdFileExplorerPreviewSource,
  SdFileExplorerSelectionAction,
  SdFileExplorerSelector,
  SdFileExplorerState,
  SdFileExplorerTransfer,
  SdFileExplorerView,
} from './file-explorer.types.js';
import { plain, safeId } from './file-explorer.utils.js';

export type FolderId = string | null;
type Item<T> = SdFileExplorerItem<T>;

export interface FolderState<T> {
  status: 'loading' | 'loaded' | 'error';
  items: readonly Item<T>[];
  /** Listed before, so the old items stay on show while it is listed again. */
  loaded: boolean;
  error?: unknown;
}
/** Where the commands of an item were opened. */
export type CommandOrigin = SdFileExplorerView | 'tree';
/** A line of the library, or a reason that a callback gave. */
export type Note = { key: string } | { text: string };
export type PreviewState =
  | { status: 'loading' | 'unavailable' }
  | { status: 'image' | 'pdf' | 'video'; source: SdFileExplorerPreviewSource }
  | { status: 'error'; reason: string };
export type ShareLink =
  { status: 'loading' } | { status: 'ready'; url: string } | { status: 'error'; reason: string };

export interface ExplorerState<T> {
  folders: ReadonlyMap<FolderId, FolderState<T>>;
  current: FolderId;
  path: readonly Item<T>[];
  expanded: ReadonlySet<string>;
  keyword: string;
  search: {
    keyword: string;
    status: FolderState<T>['status'];
    items: readonly Item<T>[];
    error?: unknown;
  } | null;
  view: SdFileExplorerView;
  /** Less than 720 pixels wide. */
  compact: boolean;
  treeOpen: boolean;
  selected: ReadonlySet<string>;
  commands: { id: string; origin: CommandOrigin } | null;
  preview: { item: Item<T>; state: PreviewState } | null;
  share: { item: Item<T>; link: ShareLink } | null;
  /** `failed` holds the reason, which can be empty. */
  newFolder: { name: string; sending: boolean; failed: string | null } | null;
  picker: { items: readonly Item<T>[]; target: Item<T> | null; selected: boolean } | null;
  moving: boolean;
  moveNote: Note | null;
  /** The files moved, but a folder could not be listed again. */
  moveUnseen: boolean;
  transfers: readonly SdFileExplorerTransfer[];
  transfersFolded: boolean;
}

type Rules<T> = {
  [Group in keyof SdFileExplorerCapabilities<T>]-?: NonNullable<SdFileExplorerCapabilities<T>[Group]>;
};
interface NormalizedOption<T> extends SdFileExplorerOption<T> {
  shareable?: Rules<T>['share']['shareable'];
  downloadable?: Rules<T>['download']['downloadable'];
  previewable?: Rules<T>['preview']['previewable'];
  uploadable?: Rules<T>['upload']['uploadable'];
  creatable?: Rules<T>['createFolder']['creatable'];
}
/** One shape for the plain callbacks and for the groups. The groups win. */
export function normalizeOption<T>(option: SdFileExplorerConfig<T>): NormalizedOption<T> {
  const { capabilities: can, dataSource } = option;
  const plainOption = option as SdFileExplorerOption<T>;
  return {
    ...plainOption,
    list: dataSource ? dataSource.onList : plainOption.list,
    search: dataSource ? dataSource.onSearch : plainOption.search,
    share: can?.share ? can.share.onShare : plainOption.share,
    download: can?.download ? can.download.onDownload : plainOption.download,
    preview: can?.preview ? can.preview.onPreview : plainOption.preview,
    upload: can?.upload ? can.upload.onUpload : plainOption.upload,
    createFolder: can?.createFolder ? can.createFolder.onCreateFolder : plainOption.createFolder,
    shareable: can?.share?.shareable,
    downloadable: can?.download?.downloadable,
    previewable: can?.preview?.previewable,
    uploadable: can?.upload?.uploadable,
    creatable: can?.createFolder?.creatable,
  };
}
export interface ExplorerConfig<T> extends NormalizedOption<T> {
  /** The buttons of a row as commands, for as long as the option has no `fileCommands`. */
  shortcuts: readonly SdFileExplorerCommand<T>[];
  /** Opens the dialog that moves a file. */
  moveCommand?: SdFileExplorerCommand<T>;
  selectionActions: readonly SdFileExplorerSelectionAction<T>[];
}
/** A rule that is missing allows. */
export const allows = <T>(rule: SdFileExplorerState<T> | undefined, context: T) =>
  typeof rule === 'function' ? !!rule(context) : rule !== false;

export function shownItems<T>(state: ExplorerState<T>, config: ExplorerConfig<T>): readonly Item<T>[] {
  const items = state.folders.get(state.current)?.items ?? [];
  const keyword = state.keyword.trim();
  if (!keyword) return items;
  if (config.search)
    return state.search?.keyword === keyword && state.search.status === 'loaded' ? state.search.items : [];
  const wanted = plain(keyword);
  return items.filter(({ name }) => plain(name).includes(wanted));
}

export type ContentState = 'loading' | 'error' | 'empty' | 'items';
export function contentState<T>(state: ExplorerState<T>, config: ExplorerConfig<T>): ContentState {
  const keyword = state.keyword.trim();
  const source = keyword && config.search ? state.search : state.folders.get(state.current);
  if (!source || (source.status === 'loading' && !('loaded' in source && source.loaded))) return 'loading';
  if (source.status === 'error') return 'error';
  return shownItems(state, config).length ? 'items' : 'empty';
}

const isPicker = <T>({ mode, onSelect, onSelectAll }: SdFileExplorerSelector<T>) =>
  mode === 'picker' || (mode === undefined && (!!onSelect || !!onSelectAll));
/** Whether the selection gets the actions of the explorer itself. */
export const usesOwnActions = <T>({ selector }: Pick<SdFileExplorerOption<T>, 'selector'>) =>
  !!selector && selector.actions === undefined && !isPicker(selector);
/** The selector when files can be selected. */
export function activeSelector<T>({ selector, selectionActions }: ExplorerConfig<T>) {
  if (!selector || selector.visible === false) return null;
  return isPicker(selector) || canAct(selectionActions) ? selector : null;
}
/** Files on show that can be selected. */
export function selectableFiles<T>(state: ExplorerState<T>, config: ExplorerConfig<T>): Item<T>[] {
  const selector = activeSelector(config);
  if (!selector) return [];
  return shownItems(state, config).filter((item) => item.kind === 'file' && !selector.disabled?.(item));
}
export const selectedFiles = <T>(state: ExplorerState<T>, config: ExplorerConfig<T>): readonly Item<T>[] =>
  Object.freeze(selectableFiles(state, config).filter(({ id }) => state.selected.has(id)));

export function commandsOf<T>(
  item: Item<T>,
  origin: CommandOrigin,
  config: ExplorerConfig<T>,
): readonly SdFileExplorerCommand<T>[] {
  if (item.kind === 'folder') return config.folderCommands ?? [];
  // The cards of the grid never had the buttons of a row.
  return config.fileCommands ?? (origin === 'list' ? config.shortcuts : []);
}

/** The commands of an item that are on show. */
export const shownCommands = <T>(item: Item<T>, origin: CommandOrigin, config: ExplorerConfig<T>) =>
  shownActions(commandsOf(item, origin, config), item, item.kind + 'Commands');

/** A narrow row has no place for the button that moves a file, so the drawer has it too. */
export const drawerCommands = <T>(item: Item<T>, origin: CommandOrigin, config: ExplorerConfig<T>) => {
  const { moveCommand } = config;
  const list = commandsOf(item, origin, config);
  const all = moveCommand && item.kind === 'file' ? [...list, moveCommand] : list;
  return shownActions(all, item, item.kind + 'Commands');
};

export interface TreeNode<T> {
  key: string;
  /** `null` is the root folder. */
  item: Item<T> | null;
  name: string;
  level: number;
  expandable: boolean;
  expanded: boolean;
  status: 'idle' | 'loading' | 'error';
  selected: boolean;
  autoId: string | undefined;
}
/** The folders on show, from top to bottom. */
export function treeNodes<T>(
  state: ExplorerState<T>,
  root: string,
  autoId: string | undefined,
): TreeNode<T>[] {
  const { folders, expanded, current } = state;
  const statusOf = (folder: FolderState<T> | undefined): TreeNode<T>['status'] =>
    folder?.status === 'error'
      ? 'error'
      : folder?.status === 'loading' && !folder.loaded
        ? 'loading'
        : 'idle';
  const nodes: TreeNode<T>[] = [
    {
      key: 'root',
      item: null,
      name: root,
      level: 1,
      expandable: false,
      expanded: true,
      status: statusOf(folders.get(null)),
      selected: current === null,
      autoId: autoId && autoId + '-tree-root',
    },
  ];
  function visit(parent: FolderId, level: number, above: readonly string[]) {
    for (const item of folders.get(parent)?.items ?? []) {
      // A folder that holds itself would never end.
      if (item.kind !== 'folder' || above.includes(item.id)) continue;
      const inside = folders.get(item.id);
      const wanted = expanded.has(item.id);
      const expandable = inside?.loaded
        ? inside.items.some(({ kind }) => kind === 'folder')
        : item.hasChildren !== false;
      const open = wanted && expandable;
      nodes.push({
        key: 'f:' + item.id,
        item,
        name: item.name,
        level,
        expandable,
        expanded: open,
        status: wanted ? statusOf(inside) : 'idle',
        selected: current === item.id,
        autoId: autoId && autoId + '-tree-' + safeId(item.id),
      });
      if (open) visit(item.id, level + 1, [...above, item.id]);
    }
  }
  visit(null, 2, []);
  return nodes;
}
/** The item of an open command list as it is now, or undefined when it is gone. */
export function commandItem<T>(state: ExplorerState<T>, config: ExplorerConfig<T>): Item<T> | undefined {
  const { commands } = state;
  if (!commands) return;
  if (commands.origin !== 'tree') return shownItems(state, config).find(({ id }) => id === commands.id);
  return treeNodes(state, '', undefined).find(({ item }) => item?.id === commands.id)?.item ?? undefined;
}

export const isActive = ({ status }: SdFileExplorerTransfer) =>
  status === 'queued' || status === 'preparing' || status === 'transferring';
