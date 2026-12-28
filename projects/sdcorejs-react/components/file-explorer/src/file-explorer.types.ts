// Adapted from SDCoreJS Angular v19 at 085d4788d (components/file-explorer/src/file-explorer.model.ts), MIT.
import type { ReactNode, Ref } from 'react';
import type { MaterialIconFontSet } from '@sdcorejs/utils/models';
import type { SdButtonColor, SdButtonType } from '../../button/index.js';

export type SdFileExplorerItemKind = 'folder' | 'file';

/** A file or a folder. Turn your own records into this shape inside `list` and `search`. */
export interface SdFileExplorerItem<T = unknown> {
  /** Your record. It comes back as it is. */
  data?: T;
  /** Stable, and unique in the whole tree. */
  id: string;
  /** The folder that holds it. `null` in the root folder. */
  parentId: string | null;
  /** With the extension for a file. */
  name: string;
  kind: SdFileExplorerItemKind;
  /** For the kind of the file and its preview. Without it the extension decides. The icon asks the extension first. */
  mimeType?: string;
  /** In bytes, for files. */
  size?: number;
  /** A date, an ISO text or milliseconds. */
  modifiedAt?: Date | string | number;
  /** `false` for a folder without folders inside, so that the tree shows no arrow. */
  hasChildren?: boolean;
  /** An image for the grid, in place of the icon. */
  thumbnailUrl?: string;
}

export interface SdFileExplorerListArgs {
  /** The folder to list. `null` is the root folder. */
  parentId: string | null;
  /** Ends when the folder is listed again or the explorer goes away. Opening another folder does not end it. */
  signal: AbortSignal;
}
export interface SdFileExplorerSearchArgs {
  /** The folder on show. `null` is the root folder. */
  parentId: string | null;
  /** Trimmed and not empty. */
  keyword: string;
  /** Ends with the next keyword, without a keyword and in another folder. */
  signal: AbortSignal;
}
export interface SdFileExplorerPreviewArgs<T = unknown> {
  item: SdFileExplorerItem<T>;
  /** Ends when the file closes or another one opens. */
  signal: AbortSignal;
}
/** An address, which stays yours, or the file itself. */
export type SdFileExplorerPreviewSource = string | Blob;

/** The bytes so far and, when known, all of them. Without a total the bar shows no percentage. */
export type SdFileExplorerProgressReporter = (loaded: number, total?: number) => void;

export interface SdFileExplorerTransferArgs {
  progress: SdFileExplorerProgressReporter;
  /** Ends when the user cancels or the explorer goes away. Hand it to `fetch`. */
  signal: AbortSignal;
}
export interface SdFileExplorerUploadArgs extends SdFileExplorerTransferArgs {
  file: File;
  /** The folder on show when the upload began. `null` is the root folder. */
  parentId: string | null;
}
export interface SdFileExplorerDownloadArgs<T = unknown> extends SdFileExplorerTransferArgs {
  item: SdFileExplorerItem<T>;
}
export interface SdFileExplorerShareArgs<T = unknown> {
  item: SdFileExplorerItem<T>;
  /** Ends when the user closes the dialog before the link is there. */
  signal: AbortSignal;
}
export interface SdFileExplorerCreateFolderArgs {
  /** The folder on show. `null` is the root folder. */
  parentId: string | null;
  /** Trimmed and not empty. */
  name: string;
}

export type SdFileExplorerView = 'list' | 'grid';

/** A state for good, or one that depends on the files or folder. It is asked again right before an action runs. */
export type SdFileExplorerState<T> = boolean | ((context: T) => boolean);

export interface SdFileExplorerActionAppearance<T> {
  /** An action needs a `title` or a `tooltip`. */
  title?: string;
  /** Names a button without a visible title. */
  tooltip?: string;
  /** A group without one shows three dots. */
  prefixIcon?: ReactNode;
  suffixIcon?: ReactNode;
  /** The font family of icons given by name. */
  fontSet?: MaterialIconFontSet | 'lucide' | null;
  /** `primary` for the selection and `secondary` for one item, unless you say so. */
  color?: SdButtonColor;
  /** `light` for a button on the selection, `text` for the rest. Without effect inside a menu. */
  type?: SdButtonType;
  /** Leaves the action out. A group without a visible child is out too. */
  hidden?: SdFileExplorerState<T>;
  disabled?: SdFileExplorerState<T>;
  /** Shows a spinner and stops the action while your own work runs. */
  loading?: SdFileExplorerState<T>;
}
/** An action with the older name `click` of its callback. */
export interface SdFileExplorerActionLeaf<T> extends SdFileExplorerActionAppearance<T> {
  click: (context: T) => void;
  onClick?: never;
  children?: never;
}
export type SdFileExplorerActionLeafDefinition<T> =
  | SdFileExplorerActionLeaf<T>
  | (SdFileExplorerActionAppearance<T> & {
      onClick: (context: T) => void;
      click?: never;
      children?: never;
    });
/** A button that opens a menu. A menu has one level. */
export interface SdFileExplorerActionGroup<T> extends SdFileExplorerActionAppearance<T> {
  children: readonly SdFileExplorerActionLeaf<T>[];
  click?: never;
  onClick?: never;
}
export interface SdFileExplorerActionGroupDefinition<T> extends SdFileExplorerActionAppearance<T> {
  children: readonly SdFileExplorerActionLeafDefinition<T>[];
  click?: never;
  onClick?: never;
}
/** Actions keep the order you give them. They wrap onto a new line, never into a menu of their own. */
export type SdFileExplorerAction<T> =
  SdFileExplorerActionLeafDefinition<T> | SdFileExplorerActionGroupDefinition<T>;
/** An action on the selected files. */
export type SdFileExplorerSelectionAction<T = unknown> = SdFileExplorerAction<
  readonly SdFileExplorerItem<T>[]
>;
/** An action on one file or folder. */
export type SdFileExplorerCommand<T = unknown> = SdFileExplorerAction<SdFileExplorerItem<T>>;

/** Selects files of the folder on show or of the results. Another folder or keyword begins anew. */
export interface SdFileExplorerSelector<T = unknown> {
  /** `true` by default. */
  visible?: boolean;
  /**
   * `actions` needs an action that can be used, `picker` selects without one. By default a selector with `onSelect` or
   * `onSelectAll` is a picker.
   */
  mode?: 'actions' | 'picker';
  /** Without a list the selection can be moved, shared and saved, as far as the option allows. `[]` takes that away. */
  actions?: readonly SdFileExplorerSelectionAction<T>[];
  /** Files that cannot be selected. */
  disabled?: (item: SdFileExplorerItem<T>) => boolean;
  onSelect?: (item: SdFileExplorerItem<T>, selectedItems: readonly SdFileExplorerItem<T>[]) => void;
  /** With all files that can be selected, or `[]`. */
  onSelectAll?: (selectedItems: readonly SdFileExplorerItem<T>[]) => void;
  /** Once when a selection ends: by the button, in another folder, with another keyword or by `reload()`. */
  onClear?: () => void;
}

export interface SdFileExplorerMoveRequest<T = unknown> {
  readonly items: readonly SdFileExplorerItem<T>[];
  /** `null` is the root folder. */
  readonly targetFolder: SdFileExplorerItem<T> | null;
  readonly source: 'drag' | 'menu' | 'keyboard' | 'api';
  /** Ends when the user cancels. What your server did already stays done. */
  readonly signal: AbortSignal;
}

/** The callbacks with a rule each. A group wins over the plain callback of the option. */
export interface SdFileExplorerCapabilities<T = unknown> {
  share?: {
    shareable?: SdFileExplorerState<SdFileExplorerItem<T>>;
    onShare: NonNullable<SdFileExplorerOption<T>['share']>;
  };
  download?: {
    downloadable?: SdFileExplorerState<SdFileExplorerItem<T>>;
    onDownload: NonNullable<SdFileExplorerOption<T>['download']>;
  };
  preview?: {
    previewable?: SdFileExplorerState<SdFileExplorerItem<T>>;
    onPreview: NonNullable<SdFileExplorerOption<T>['preview']>;
  };
  upload?: {
    uploadable?: SdFileExplorerState<{ parentId: string | null }>;
    onUpload: NonNullable<SdFileExplorerOption<T>['upload']>;
  };
  createFolder?: {
    creatable?: SdFileExplorerState<{ parentId: string | null }>;
    onCreateFolder: NonNullable<SdFileExplorerOption<T>['createFolder']>;
  };
}

/** Only `list` is needed. Each other callback brings its own buttons. A callback may return a promise. */
export interface SdFileExplorerOption<T = unknown> {
  /** The files and folders right inside a folder. Asked once for each folder, until something changes there. */
  list: (args: SdFileExplorerListArgs) => SdFileExplorerItem<T>[] | Promise<SdFileExplorerItem<T>[]>;
  /** Asked 300 ms after the last key. Without it the search looks through the names of the folder on show. */
  search?: (args: SdFileExplorerSearchArgs) => SdFileExplorerItem<T>[] | Promise<SdFileExplorerItem<T>[]>;
  /** For images, PDF files and videos. Other files are not asked for. */
  preview?: (
    args: SdFileExplorerPreviewArgs<T>,
  ) =>
    SdFileExplorerPreviewSource | null | undefined | Promise<SdFileExplorerPreviewSource | null | undefined>;
  /** Return the file to save it, or nothing after you handed it to the browser yourself. */
  download?: (args: SdFileExplorerDownloadArgs<T>) => Blob | void | Promise<Blob | void>;
  /** Returns the address to share. */
  share?: (args: SdFileExplorerShareArgs<T>) => string | Promise<string>;
  /** Sends one file. Three files at a time, the others wait. */
  upload?: (
    args: SdFileExplorerUploadArgs,
  ) => SdFileExplorerItem<T> | void | Promise<SdFileExplorerItem<T> | void>;
  createFolder?: (
    args: SdFileExplorerCreateFolderArgs,
  ) => SdFileExplorerItem<T> | void | Promise<SdFileExplorerItem<T> | void>;
  /** Moves files to another folder. Return `false` when nothing was moved. */
  move?: {
    movable?: SdFileExplorerState<SdFileExplorerMoveRequest<T>>;
    onMove: (request: SdFileExplorerMoveRequest<T>) => boolean | void | Promise<boolean | void>;
  };
  capabilities?: SdFileExplorerCapabilities<T>;
  dataSource?: never;
  title?: string;
  /** Shown with a title only. */
  description?: string;
  /** The name of the root folder. "All files" by default. */
  rootLabel?: string;
  /** `'list'` by default. The user can change it. */
  defaultView?: SdFileExplorerView;
  selector?: SdFileExplorerSelector<T>;
  /** Actions on a file. A list, even an empty one, takes the place of the buttons to share and save. */
  fileCommands?: readonly SdFileExplorerCommand<T>[];
  /** Actions on a folder, also in the tree. The root folder has none. */
  folderCommands?: readonly SdFileExplorerCommand<T>[];
  autoId?: string;
}
/** `list` and `search` under the names of a data source. */
export interface SdFileExplorerDataSourceOption<T = unknown> extends Omit<
  SdFileExplorerOption<T>,
  'list' | 'search' | 'dataSource'
> {
  dataSource: { onList: SdFileExplorerOption<T>['list']; onSearch?: SdFileExplorerOption<T>['search'] };
  list?: never;
  search?: never;
}
export type SdFileExplorerConfig<T = unknown> = SdFileExplorerOption<T> | SdFileExplorerDataSourceOption<T>;

export interface SdFileExplorerOpenEvent<T = unknown> {
  item: SdFileExplorerItem<T>;
  /** The folders from the first level down to the one on show. */
  path: readonly SdFileExplorerItem<T>[];
}

export type SdFileExplorerTransferDirection = 'upload' | 'download';
/**
 * `queued` waits for its turn, `preparing` runs without progress so far, `transferring` has progress. An `error` and a
 * `cancelled` one can start again.
 */
export type SdFileExplorerTransferStatus =
  'queued' | 'preparing' | 'transferring' | 'done' | 'error' | 'cancelled';
export interface SdFileExplorerTransfer {
  readonly id: string;
  readonly direction: SdFileExplorerTransferDirection;
  readonly name: string;
  readonly status: SdFileExplorerTransferStatus;
  readonly loaded?: number;
  readonly total?: number;
  /** From 0 to 100, with a known total only. */
  readonly percent?: number;
  /** The browser saves the file. */
  readonly handedOff?: boolean;
  readonly error?: unknown;
}

export interface SdFileExplorerColumnContext<T = unknown> {
  item: SdFileExplorerItem<T>;
  data: T | undefined;
  index: number;
}
/** A column of your own, in the list only. */
export interface SdFileExplorerColumn<T = unknown> {
  /** Unique. A second column with the same id is left out. */
  id: string;
  title: string;
  /** `'160px'` by default. */
  width?: string;
  render: (context: SdFileExplorerColumnContext<T>) => ReactNode;
}

export interface SdFileExplorerRef<T = unknown> {
  /** Uploads and downloads, the oldest first. Read it to warn before the user leaves. */
  readonly transfers: readonly SdFileExplorerTransfer[];
  /** Lists the open folders again and forgets the others. */
  reload: () => void;
  /** Moves files on show. `false` when nothing moved or the folders could not be listed afterwards. */
  moveFiles: (
    items: readonly SdFileExplorerItem<T>[],
    targetFolder: SdFileExplorerItem<T> | null,
    source?: SdFileExplorerMoveRequest<T>['source'],
  ) => Promise<boolean>;
  cancelMove: () => void;
  /** Lists the folders again after a move. It never moves anything. */
  retryMoveRefresh: () => Promise<boolean>;
}
export interface SdFileExplorerProps<T = unknown> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdFileExplorerRef<T>>;
  option: SdFileExplorerConfig<T>;
  columns?: readonly SdFileExplorerColumn<T>[];
  /** Once each time the user opens a file. Folders open without it. */
  onOpen?: (event: SdFileExplorerOpenEvent<T>) => void;
}
