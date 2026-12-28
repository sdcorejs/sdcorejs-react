// Adapted from SDCoreJS Angular v19 at 085d4788d (components/file-explorer/src/file-explorer.component.ts), MIT.
import { SdUtilities } from '../../../utilities/extensions/index.js';
import { blocked, type ShownLeaf } from './file-explorer-actions.js';
import type {
  SdFileExplorerActionGroupDefinition,
  SdFileExplorerItem,
  SdFileExplorerMoveRequest,
  SdFileExplorerOpenEvent,
  SdFileExplorerTransfer,
  SdFileExplorerTransferArgs,
  SdFileExplorerView,
} from './file-explorer.types.js';
import { previewKind, reasonOf } from './file-explorer.utils.js';
import {
  activeSelector,
  allows,
  commandItem,
  drawerCommands,
  contentState,
  isActive,
  selectableFiles,
  selectedFiles,
  shownItems,
  type CommandOrigin,
  type ExplorerConfig,
  type ExplorerState,
  type FolderId,
  type FolderState,
  type PreviewState,
  type ShareLink,
} from './file-explorer-view.js';

const searchDelay = 300;
const parallelUploads = 3;
/** Below this the columns leave no room for a name beside its icon. */
const compactWidth = 800;
/** Some browsers still read the file after the click that saves it. */
const saveMs = 40_000;

interface Job {
  id: string;
  upload: boolean;
  /** The folder to list again after an upload. */
  parentId: FolderId;
  name: string;
  run: (args: SdFileExplorerTransferArgs) => unknown;
  call?: AbortController;
  /** Counts as one of the uploads that run at the same time. */
  counts?: boolean;
}
interface Pressed {
  id: string;
  origin: CommandOrigin;
  /** The places of the group and of the action. A list can be a new one after every render. */
  group: string | undefined;
  key: string;
  label: string;
}
type Item<T> = SdFileExplorerItem<T>;
type Source = SdFileExplorerMoveRequest['source'];

function save(file: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), saveMs);
}

/** Holds the state of one explorer and calls the option. The component shows the state. */
export class ExplorerStore<T> {
  #state: ExplorerState<T>;
  #config: ExplorerConfig<T>;
  /** Said when a rule forbids what waited for its turn. */
  #refusal = '';
  #onOpen?: (event: SdFileExplorerOpenEvent<T>) => void;
  readonly #listeners = new Set<() => void>();
  #connected = false;
  readonly #lists = new Map<FolderId, AbortController>();
  readonly #jobs = new Map<string, Job>();
  #queue: Job[] = [];
  #uploads = 0;
  #count = 0;
  #timer?: ReturnType<typeof setTimeout>;
  #search?: AbortController;
  #preview?: AbortController;
  #share?: AbortController;
  #move?: AbortController;
  #movedFolders: FolderId[] = [];
  #pressed?: Pressed;
  #drag?: { token: string; items: readonly Item<T>[]; selected: boolean };

  constructor(config: ExplorerConfig<T>) {
    this.#config = config;
    this.#state = {
      folders: new Map(),
      current: null,
      path: [],
      expanded: new Set(),
      keyword: '',
      search: null,
      view: config.defaultView ?? 'list',
      compact: false,
      treeOpen: false,
      selected: new Set(),
      commands: null,
      preview: null,
      share: null,
      newFolder: null,
      picker: null,
      moving: false,
      moveNote: null,
      moveUnseen: false,
      transfers: [],
      transfersFolded: false,
    };
  }

  readonly subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };
  readonly get = () => this.#state;

  /** Takes the option of the last render. Its functions can be new ones each time. */
  configure(
    config: ExplorerConfig<T>,
    refusal: string,
    onOpen?: (event: SdFileExplorerOpenEvent<T>) => void,
  ) {
    const before = this.#config;
    this.#config = config;
    this.#refusal = refusal;
    this.#onOpen = onOpen;
    if (!activeSelector(config)) this.#clearSelected();
    if (!config.share) this.closeShare();
    if (!config.move) this.cancelMove();
    if (!!before.search !== !!config.search) this.#find(true);
    this.#settle(true);
  }
  /** Starts to read. The function that comes back ends everything that still runs. */
  readonly connect = () => {
    this.#connected = true;
    for (const [id, { status }] of this.#state.folders) if (status === 'loading') void this.#list(id);
    this.#need(null);
    if (this.#state.keyword.trim()) this.#find(true);
    return () => {
      this.#connected = false;
      for (const call of this.#lists.values()) call.abort();
      this.#lists.clear();
      clearTimeout(this.#timer);
      this.#search?.abort();
      this.#pressed = undefined;
      this.#drag = undefined;
      this.closePreview();
      this.closeShare();
      this.cancelMove();
      for (const { id } of this.#state.transfers) this.cancelTransfer(id);
    };
  };

  #set(change: Partial<ExplorerState<T>>) {
    this.#state = { ...this.#state, ...change };
    this.#settle();
    for (const listener of this.#listeners) listener();
  }
  /** Forgets selected files and open commands that are gone, so that they do not come back on their own. */
  #settle(tell = false) {
    const state = this.#state;
    const config = this.#config;
    if (state.selected.size && contentState(state, config) !== 'loading') {
      const kept = selectedFiles(state, config);
      if (kept.length !== state.selected.size)
        this.#state = { ...this.#state, selected: new Set(kept.map(({ id }) => id)) };
    }
    if (state.commands) {
      const item = commandItem(state, config);
      if (!item || !drawerCommands(item, state.commands.origin, config).length)
        this.#state = { ...this.#state, commands: null };
    }
    if (tell && this.#state !== state) for (const listener of this.#listeners) listener();
  }

  // ---- Folders ----

  #need(id: FolderId) {
    const folder = this.#state.folders.get(id);
    if (!folder || folder.status === 'error') void this.#list(id);
  }
  /** Lists a folder again when somebody saw it. The next visit lists the others. */
  #refresh(id: FolderId) {
    if (this.#state.folders.has(id)) void this.#list(id);
  }
  #setFolder(id: FolderId, folder: FolderState<T>) {
    this.#set({ folders: new Map(this.#state.folders).set(id, folder) });
  }
  async #list(parentId: FolderId) {
    this.#lists.get(parentId)?.abort();
    const call = new AbortController();
    this.#lists.set(parentId, call);
    const before = this.#state.folders.get(parentId);
    const loaded = !!before?.loaded;
    this.#setFolder(parentId, { status: 'loading', items: loaded ? before.items : [], loaded });
    try {
      const items = await this.#config.list({ parentId, signal: call.signal });
      if (call.signal.aborted) return;
      this.#setFolder(parentId, { status: 'loaded', items: Array.isArray(items) ? items : [], loaded: true });
    } catch (error) {
      if (call.signal.aborted) return;
      this.#setFolder(parentId, { status: 'error', items: [], loaded: false, error });
    } finally {
      if (this.#lists.get(parentId) === call) this.#lists.delete(parentId);
    }
  }
  readonly retryFolder = (id: FolderId) => void this.#list(id);
  readonly retry = () => {
    if (this.#state.keyword.trim() && this.#config.search) this.#find(true);
    else void this.#list(this.#state.current);
  };
  readonly reload = () => {
    this.#clearSelected();
    this.closeCommands();
    const { current, expanded, path } = this.#state;
    const keep = new Set<FolderId>([null, current, ...expanded, ...path.map(({ id }) => id)]);
    const folders = new Map(this.#state.folders);
    for (const id of [...folders.keys()]) {
      if (keep.has(id)) continue;
      this.#lists.get(id)?.abort();
      folders.delete(id);
    }
    this.#set({ folders });
    for (const id of folders.keys()) void this.#list(id);
    this.#need(current);
    if (this.#state.keyword.trim()) this.#find(true);
  };

  #pathTo(folder: Item<T>): Item<T>[] {
    const { folders, path } = this.#state;
    const known = new Map(path.map((item) => [item.id, item]));
    for (const { items } of folders.values()) for (const item of items) known.set(item.id, item);
    const chain = [folder];
    let { parentId } = folder;
    while (parentId !== null) {
      const parent = known.get(parentId);
      // A result can sit in a folder nobody opened. The way back then goes through the folder on show.
      if (!parent || chain.includes(parent))
        return [...path.filter(({ id }) => !chain.some((item) => item.id === id)), folder];
      chain.unshift(parent);
      ({ parentId } = parent);
    }
    return chain;
  }
  readonly openFolder = (folder: Item<T> | null) => {
    const id = folder?.id ?? null;
    if (id !== this.#state.current || this.#state.keyword.trim()) this.#clearSelected();
    this.closeCommands();
    this.closePreview();
    this.#stopSearch();
    const path = folder ? this.#pathTo(folder) : [];
    const expanded = new Set([...this.#state.expanded, ...path.map((item) => item.id)]);
    this.#set({ current: id, path, expanded, keyword: '', search: null, treeOpen: false });
    this.#need(null);
    for (const { parentId } of path) this.#need(parentId);
    this.#need(id);
  };
  readonly toggleFolder = (id: string) => {
    const expanded = new Set(this.#state.expanded);
    const opens = !expanded.delete(id);
    if (opens) expanded.add(id);
    this.#set({ expanded });
    if (opens) this.#need(id);
  };

  // ---- Layout ----

  readonly setView = (view: SdFileExplorerView) => this.#set({ view });
  readonly setTreeOpen = (treeOpen: boolean) => this.#set({ treeOpen });
  readonly setWidth = (width: number) => {
    const compact = width > 0 && width < compactWidth;
    if (compact === this.#state.compact) return;
    this.closeCommands();
    this.#set({ compact, treeOpen: false });
  };
  readonly foldTransfers = (transfersFolded: boolean) => this.#set({ transfersFolded });

  // ---- Search ----

  #stopSearch() {
    clearTimeout(this.#timer);
    this.#search?.abort();
  }
  #find(now = false) {
    this.#stopSearch();
    const keyword = this.#state.keyword.trim();
    if (!keyword || !this.#config.search) {
      if (this.#state.search) this.#set({ search: null });
      return;
    }
    this.#set({ search: { keyword, status: 'loading', items: [] } });
    if (now) void this.#ask(keyword);
    else this.#timer = setTimeout(() => void this.#ask(keyword), searchDelay);
  }
  async #ask(keyword: string) {
    const call = (this.#search = new AbortController());
    try {
      const parentId = this.#state.current;
      const items = await this.#config.search?.({ parentId, keyword, signal: call.signal });
      if (call.signal.aborted) return;
      this.#set({ search: { keyword, status: 'loaded', items: Array.isArray(items) ? items : [] } });
    } catch (error) {
      if (!call.signal.aborted) this.#set({ search: { keyword, status: 'error', items: [], error } });
    }
  }
  readonly setKeyword = (keyword: string) => {
    if (keyword.trim() === this.#state.keyword.trim()) {
      this.#set({ keyword });
      return;
    }
    this.#clearSelected();
    this.closeCommands();
    this.#set({ keyword });
    this.#find();
  };

  // ---- Files ----

  readonly openFile = (item: Item<T>) => {
    this.#onOpen?.({ item, path: this.#state.path });
    void this.#loadPreview(item);
  };
  readonly retryPreview = () => {
    if (this.#state.preview) void this.#loadPreview(this.#state.preview.item);
  };
  readonly failPreview = () => {
    const { preview } = this.#state;
    if (preview) this.#set({ preview: { ...preview, state: { status: 'error', reason: '' } } });
  };
  readonly closePreview = () => {
    this.#preview?.abort();
    if (this.#state.preview) this.#set({ preview: null });
  };
  async #loadPreview(item: Item<T>) {
    this.#preview?.abort();
    const kind = previewKind(item);
    const show = (state: PreviewState) => this.#set({ preview: { item, state } });
    const without: PreviewState =
      kind === 'image' && item.thumbnailUrl
        ? { status: 'image', source: item.thumbnailUrl }
        : { status: 'unavailable' };
    const { preview, previewable } = this.#config;
    // A file without a viewer is not asked for: nobody wants to load it for nothing.
    if (!kind || !preview || !allows(previewable, item)) return show(without);
    const call = (this.#preview = new AbortController());
    show({ status: 'loading' });
    try {
      const source = await preview({ item, signal: call.signal });
      if (!call.signal.aborted) show(source ? { status: kind, source } : without);
    } catch (error) {
      if (!call.signal.aborted) show({ status: 'error', reason: reasonOf(error) });
    }
  }

  readonly openShare = (item: Item<T>) => {
    if (this.#config.share && allows(this.#config.shareable, item)) void this.#loadLink(item);
  };
  readonly retryShare = () => {
    if (this.#state.share) this.openShare(this.#state.share.item);
  };
  readonly closeShare = () => {
    this.#share?.abort();
    if (this.#state.share) this.#set({ share: null });
  };
  async #loadLink(item: Item<T>) {
    this.#share?.abort();
    const call = (this.#share = new AbortController());
    const show = (link: ShareLink) => this.#set({ share: { item, link } });
    show({ status: 'loading' });
    try {
      const answer: unknown = await this.#config.share?.({ item, signal: call.signal });
      if (call.signal.aborted) return;
      const url = typeof answer === 'string' ? answer.trim() : '';
      show(url ? { status: 'ready', url } : { status: 'error', reason: '' });
    } catch (error) {
      if (!call.signal.aborted) show({ status: 'error', reason: reasonOf(error) });
    }
  }

  // ---- Selection ----

  #clearSelected() {
    if (!this.#state.selected.size) return;
    this.#set({ selected: new Set() });
    this.#config.selector?.onClear?.();
  }
  readonly clearSelection = () => this.#clearSelected();
  readonly toggleFile = (item: Item<T>) => {
    if (!selectableFiles(this.#state, this.#config).some(({ id }) => id === item.id)) return;
    const selected = new Set(this.#state.selected);
    if (!selected.delete(item.id)) selected.add(item.id);
    this.#set({ selected });
    this.#config.selector?.onSelect?.(item, selectedFiles(this.#state, this.#config));
  };
  readonly toggleAll = () => {
    const files = selectableFiles(this.#state, this.#config);
    if (!files.length) return;
    const all = files.every(({ id }) => this.#state.selected.has(id));
    this.#set({ selected: new Set(all ? [] : files.map(({ id }) => id)) });
    this.#config.selector?.onSelectAll?.(selectedFiles(this.#state, this.#config));
  };

  // ---- Commands on a narrow layout ----

  readonly openCommands = (id: string, origin: CommandOrigin) => {
    this.#pressed = undefined;
    this.#set({ commands: { id, origin } });
  };
  readonly closeCommands = () => {
    this.#pressed = undefined;
    if (this.#state.commands) this.#set({ commands: null });
  };
  /** Closes the drawer first. A dialog of the command then keeps the focus it takes. */
  readonly press = (
    action: ShownLeaf<Item<T>>,
    group: { key: string; group: SdFileExplorerActionGroupDefinition<Item<T>> } | undefined,
  ) => {
    const { commands } = this.#state;
    if (!commands) return;
    const pressed = { ...commands, group: group?.key, key: action.key, label: action.label };
    if (this.#runnable(pressed)) {
      this.#set({ commands: null });
      this.#pressed = pressed;
    } else this.#set({ commands: { ...commands } });
  };
  /** The drawer is gone, so the command can run. The page may have changed, so its rules are asked again. */
  readonly runPressed = () => {
    const found = this.#pressed && this.#runnable(this.#pressed);
    this.#pressed = undefined;
    if (found) (found.leaf.onClick ?? found.leaf.click)?.(found.item);
  };
  #runnable(pressed: Pressed) {
    const item = commandItem({ ...this.#state, commands: pressed }, this.#config);
    if (!item) return;
    let list = drawerCommands(item, pressed.origin, this.#config);
    if (pressed.group !== undefined) {
      const group = list.find(({ key }) => key === pressed.group);
      if (!group?.children || blocked(group.group, item)) return;
      list = group.children;
    }
    const action = list.find(({ key, label }) => key === pressed.key && label === pressed.label);
    return action && !action.children && !blocked(action.leaf, item)
      ? { item, leaf: action.leaf }
      : undefined;
  }

  // ---- New folder ----

  readonly openNewFolder = () => this.#set({ newFolder: { name: '', sending: false, failed: null } });
  readonly nameFolder = (name: string) => {
    const { newFolder } = this.#state;
    if (newFolder) this.#set({ newFolder: { ...newFolder, name } });
  };
  readonly closeNewFolder = () => this.#set({ newFolder: null });
  readonly createFolder = async () => {
    const { newFolder, current: parentId, moving } = this.#state;
    const { createFolder, creatable } = this.#config;
    const name = newFolder?.name.trim();
    if (!name || newFolder?.sending || moving || !createFolder || !allows(creatable, { parentId })) return;
    const sent = { name: newFolder!.name, sending: true, failed: null };
    this.#set({ newFolder: sent });
    try {
      await createFolder({ parentId, name });
      if (!this.#connected) return;
      if (this.#state.newFolder === sent) this.closeNewFolder();
      if (parentId !== null) this.#set({ expanded: new Set([...this.#state.expanded, parentId]) });
      this.#refresh(parentId);
    } catch (error) {
      if (this.#state.newFolder?.sending)
        this.#set({ newFolder: { ...this.#state.newFolder, sending: false, failed: reasonOf(error) } });
    }
  };

  // ---- Moving ----

  readonly openPicker = (items: readonly Item<T>[]) => {
    if (!this.#config.move || this.#state.moving || !items.length) return;
    const selected = selectedFiles(this.#state, this.#config);
    this.#set({
      picker: { items: [...items], target: null, selected: items.every((item) => selected.includes(item)) },
    });
  };
  readonly pickTarget = (target: Item<T> | null) => {
    const { picker } = this.#state;
    if (picker) this.#set({ picker: { ...picker, target } });
  };
  readonly closePicker = () => {
    this.cancelMove();
    if (this.#state.picker) this.#set({ picker: null });
  };
  /** Whether the files can go to the chosen folder. */
  readonly canPick = () => {
    const { picker, moving } = this.#state;
    return !!picker && !moving && this.#movable(picker.items, picker.target, 'menu', picker.selected);
  };
  readonly movePicked = async (source: Source) => {
    const { picker } = this.#state;
    if (picker && (await this.#run(picker.items, picker.target, source, picker.selected))) this.closePicker();
  };
  readonly moveFiles = (items: readonly Item<T>[], target: Item<T> | null, source: Source = 'api') =>
    this.#run(items, target, source, false);
  readonly cancelMove = () => {
    this.#drag = undefined;
    if (!this.#move) return;
    this.#move.abort();
    this.#move = undefined;
    this.#set({ moving: false, moveNote: { key: 'move.cancelled' } });
  };
  /** Lists the folders again. The files moved already. */
  readonly retryMoveRefresh = async () => {
    if (!this.#state.moveUnseen || this.#state.moving) return false;
    const call = (this.#move = new AbortController());
    this.#set({ moving: true });
    return this.#lookAgain(call);
  };

  #movable(
    items: readonly Item<T>[],
    target: Item<T> | null,
    source: Source,
    selected: boolean,
    { signal } = new AbortController(),
  ): boolean {
    const { move } = this.#config;
    if (!move || !items.length || new Set(items.map(({ id }) => id)).size !== items.length) return false;
    const isKnown = [...this.#state.folders.values()].some((folder) => folder.items.includes(target!));
    if (target && (target.kind !== 'folder' || !isKnown)) return false;
    const shown = shownItems(this.#state, this.#config);
    const selectable = selected ? selectableFiles(this.#state, this.#config) : shown;
    const fits = (item: Item<T>) =>
      item.kind === 'file' &&
      item.parentId !== (target?.id ?? null) &&
      shown.includes(item) &&
      selectable.includes(item);
    if (!items.every(fits)) return false;
    return allows(move.movable, { items: Object.freeze([...items]), targetFolder: target, source, signal });
  }
  async #run(items: readonly Item<T>[], target: Item<T> | null, source: Source, selected: boolean) {
    const { moving, moveUnseen, newFolder, transfers } = this.#state;
    const uploading = transfers.some((transfer) => transfer.direction === 'upload' && isActive(transfer));
    if (moving || moveUnseen || uploading || newFolder?.sending || !this.#connected) return false;
    const call = new AbortController();
    if (!this.#movable(items, target, source, selected, call)) return false;
    // The page may change these files itself while it moves them.
    const ids = new Set(items.map(({ id }) => id));
    const touched: FolderId[] = [target?.id ?? null, ...items.map(({ parentId }) => parentId)];
    for (const [id, folder] of this.#state.folders)
      if (folder.items.some((item) => ids.has(item.id))) touched.push(id);
    this.#move = call;
    this.#set({ moving: true, moveNote: { key: 'move.pending' } });
    try {
      const answer = await this.#config.move!.onMove(
        Object.freeze({
          items: Object.freeze([...items]),
          targetFolder: target,
          source,
          signal: call.signal,
        }),
      );
      if (call.signal.aborted) return false;
      if (answer === false) {
        this.#endMove({ key: 'move.cancelled' });
        return false;
      }
    } catch (error) {
      const text = reasonOf(error);
      if (!call.signal.aborted) this.#endMove(text ? { text } : { key: 'move.error' });
      return false;
    }
    this.#movedFolders = [...new Set(touched)];
    this.#clearSelected();
    return this.#lookAgain(call);
  }
  #endMove(moveNote: ExplorerState<T>['moveNote'], moveUnseen = false) {
    this.#move = undefined;
    this.#set({ moving: false, moveNote, moveUnseen });
  }
  async #lookAgain(call: AbortController) {
    const known = this.#movedFolders.filter((id) => this.#state.folders.has(id));
    await Promise.all(known.map((id) => this.#list(id)));
    if (call.signal.aborted) return false;
    const failed = known.some((id) => this.#state.folders.get(id)?.status !== 'loaded');
    this.#endMove({ key: failed ? 'move.refresh-error' : 'move.done' }, failed);
    if (!failed && this.#state.keyword.trim()) this.#find(true);
    return !failed;
  }

  /** Begins to drag a file, with the whole selection when it is part of it. The key works in this explorer only. */
  readonly startDrag = (id: string | undefined): string | undefined => {
    const file = shownItems(this.#state, this.#config).find((item) => item.id === id && item.kind === 'file');
    if (!file || !this.#config.move || this.#state.moving) return;
    const chosen = selectedFiles(this.#state, this.#config);
    const selected = chosen.includes(file);
    const token = SdUtilities.generateUuid();
    this.#drag = { token, items: selected ? chosen : [file], selected };
    return token;
  };
  readonly endDrag = () => {
    this.#drag = undefined;
  };
  #folder(id: string): Item<T> | null | undefined {
    if (!id) return null;
    const items = [...this.#state.folders.values()].flatMap((folder) => folder.items);
    return items.find((item) => item.id === id && item.kind === 'folder');
  }
  /** The id is empty for the root folder. */
  readonly canDrop = (id: string) => {
    const folder = this.#folder(id);
    if (!this.#drag || folder === undefined || this.#state.moving) return false;
    return this.#movable(this.#drag.items, folder, 'drag', this.#drag.selected);
  };
  readonly drop = (token: string, id: string) => {
    const drag = this.#drag;
    const folder = this.#folder(id);
    this.#drag = undefined;
    if (drag?.token === token && folder !== undefined)
      void this.#run(drag.items, folder, 'drag', drag.selected);
  };

  // ---- Uploads and downloads ----

  readonly canUpload = () => {
    const { upload, uploadable } = this.#config;
    return !!upload && !this.#state.moving && allows(uploadable, { parentId: this.#state.current });
  };
  readonly upload = (files: readonly File[]) => {
    if (!files.length || !this.canUpload()) return;
    const parentId = this.#state.current;
    this.#add(
      files.map((file) => ({
        upload: true,
        parentId,
        name: file.name,
        run: (args) => {
          const { upload, uploadable } = this.#config;
          if (!upload || !allows(uploadable, { parentId })) throw new Error(this.#refusal);
          return upload({ file, parentId, ...args });
        },
      })),
    );
  };
  readonly download = (item: Item<T>) => {
    if (!this.#config.download || !allows(this.#config.downloadable, item)) return;
    const run: Job['run'] = (args) => {
      const { download, downloadable } = this.#config;
      if (!download || !allows(downloadable, item)) throw new Error(this.#refusal);
      return download({ item, ...args });
    };
    this.#add([{ upload: false, parentId: item.parentId, name: item.name, run }]);
  };
  #add(list: Omit<Job, 'id'>[]) {
    const jobs = list.map((job): Job => ({ ...job, id: 't' + ++this.#count }));
    for (const job of jobs) this.#jobs.set(job.id, job);
    const added = jobs.map(({ id, name, upload }): SdFileExplorerTransfer => {
      return { id, name, direction: upload ? 'upload' : 'download', status: 'queued' };
    });
    this.#set({ transfers: [...this.#state.transfers, ...added], transfersFolded: false });
    for (const job of jobs) this.#schedule(job);
  }
  #schedule(job: Job) {
    if (!job.upload) void this.#start(job);
    else {
      this.#queue.push(job);
      this.#pump();
    }
  }
  #pump() {
    while (this.#connected && this.#uploads < parallelUploads && this.#queue.length) {
      const job = this.#queue.shift()!;
      if (this.#transfer(job.id)?.status !== 'queued') continue;
      job.counts = true;
      this.#uploads++;
      void this.#start(job);
    }
  }
  #release(job: Job) {
    if (!job.counts) return;
    job.counts = false;
    this.#uploads--;
    this.#pump();
  }
  #transfer(id: string) {
    return this.#state.transfers.find((transfer) => transfer.id === id);
  }
  #change(id: string, change: Partial<SdFileExplorerTransfer>) {
    const transfers = this.#state.transfers.map((item) => (item.id === id ? { ...item, ...change } : item));
    this.#set({ transfers });
  }
  async #start(job: Job) {
    const call = (job.call = new AbortController());
    const { id } = job;
    const over = () => call.signal.aborted || job.call !== call;
    this.#change(id, { status: 'preparing' });
    try {
      const result = await job.run({
        signal: call.signal,
        progress: (bytes, all) => {
          const now = this.#transfer(id);
          if (over() || !now || !isActive(now)) return;
          const loaded = bytes > 0 && Number.isFinite(bytes) ? bytes : 0;
          const total = all && all > 0 && Number.isFinite(all) ? all : undefined;
          const percent = total && Math.min(100, Math.round((loaded / total) * 100));
          this.#change(id, { status: 'transferring', loaded, total, percent });
        },
      });
      if (over()) return;
      const file = !job.upload && result instanceof Blob ? result : undefined;
      if (file) save(file, job.name);
      const percent = this.#transfer(id)?.total ? 100 : undefined;
      this.#change(id, { status: 'done', percent, handedOff: job.upload ? undefined : !file });
      if (job.upload) this.#refresh(job.parentId);
    } catch (error) {
      if (!over()) this.#change(id, { status: 'error', error });
    } finally {
      // A cancelled upload gave its place away, and the job can run again by now.
      if (!over()) this.#release(job);
    }
  }
  readonly cancelTransfer = (id: string) => {
    const job = this.#jobs.get(id);
    const transfer = this.#transfer(id);
    if (!job || !transfer || !isActive(transfer)) return;
    if (transfer.status !== 'queued') job.call?.abort();
    this.#change(id, { status: 'cancelled' });
    this.#release(job);
  };
  readonly retryTransfer = (id: string) => {
    const job = this.#jobs.get(id);
    const status = this.#transfer(id)?.status;
    if (!job || (status !== 'error' && status !== 'cancelled') || (job.upload && this.#state.moving)) return;
    const { name, direction } = this.#transfer(id)!;
    const transfers = this.#state.transfers.map((item): SdFileExplorerTransfer =>
      item.id === id ? { id, name, direction, status: 'queued' } : item,
    );
    this.#set({ transfers });
    this.#schedule(job);
  };
  readonly dismissTransfer = (id: string) => this.#forget((transfer) => transfer.id === id);
  readonly clearTransfers = () => this.#forget(() => true);
  #forget(wanted: (transfer: SdFileExplorerTransfer) => boolean) {
    const transfers = this.#state.transfers.filter((item) => isActive(item) || !wanted(item));
    for (const { id } of this.#state.transfers)
      if (!transfers.some((item) => item.id === id)) this.#jobs.delete(id);
    this.#set({ transfers });
  }
}
