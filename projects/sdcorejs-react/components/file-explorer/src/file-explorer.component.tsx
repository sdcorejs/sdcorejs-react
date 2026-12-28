// Adapted from SDCoreJS Angular v19 at 085d4788d (components/file-explorer), MIT.
import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import { useMedia } from '../../../core/media.js';
import { SdTooltip } from '../../../directives/index.js';
import { SdBreadcrumb, type SdBreadcrumbItem } from '../../breadcrumb/index.js';
import { SdButton } from '../../button/index.js';
import { SdDataState } from '../../data-state/index.js';
import {
  GlyphFolder,
  GlyphFolderInput,
  GlyphLayoutGrid,
  GlyphList,
  GlyphMenu,
  GlyphPlus,
  GlyphRefreshCw,
  GlyphSearch,
  GlyphUpload,
  GlyphX,
} from '../../icon/src/lucide.js';
import { SdInform } from '../../inform/index.js';
import { Actions, useTexts } from './explorer-actions.js';
import { CommandDrawer, MovePicker, NewFolder, Share } from './explorer-dialogs.js';
import { Items } from './explorer-items.js';
import { Preview } from './explorer-preview.js';
import { Transfers } from './explorer-transfers.js';
import { FolderTree } from './explorer-tree.js';
import { ExplorerStore } from './file-explorer-store.js';
import type {
  SdFileExplorerColumn,
  SdFileExplorerCommand,
  SdFileExplorerItem,
  SdFileExplorerProps,
  SdFileExplorerSelectionAction,
} from './file-explorer.types.js';
import { reasonOf } from './file-explorer.utils.js';
import {
  activeSelector,
  allows,
  contentState,
  normalizeOption,
  selectableFiles,
  selectedFiles,
  shownItems,
  treeNodes,
  usesOwnActions,
  type FolderId,
} from './file-explorer-view.js';

/** Marks the files of an explorer. Files from the computer have another type. */
const moveType = 'application/x-sd-file-explorer-move';

function droppedFiles({ items, files }: DataTransfer): File[] {
  const entries = [...(items ?? [])];
  if (typeof entries[0]?.webkitGetAsEntry !== 'function') return [...files];
  // A dropped folder looks like an empty file that nobody can read.
  return entries.flatMap((entry) =>
    entry.kind === 'file' && !entry.webkitGetAsEntry()?.isDirectory ? (entry.getAsFile() ?? []) : [],
  );
}
/** An event from a dialog or a menu comes through React, but it did not happen in the explorer. */
const isInside = ({ currentTarget, target }: { currentTarget: Element; target: EventTarget }) =>
  target instanceof Node && currentTarget.contains(target);

/** Folders and files of any storage: search, preview, upload, download, share and move, as far as the option goes. */
export function SdFileExplorer<T = unknown>({ ref, option, columns, onOpen }: SdFileExplorerProps<T>) {
  const { text } = useTexts();
  const id = useId();
  const touch = useMedia('(pointer: coarse)');
  const [store] = useState(
    () => new ExplorerStore<T>({ ...normalizeOption(option), shortcuts: [], selectionActions: [] }),
  );
  const state = useSyncExternalStore(store.subscribe, store.get, store.get);
  const host = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const treePanel = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [main, setMain] = useState<HTMLElement | null>(null);

  const shareLabel = text('share');
  const downloadLabel = text('download');
  const moveLabel = text('move.to');
  const config = useMemo(() => {
    const normalized = normalizeOption(option);
    const { share, shareable, download, downloadable, move, selector } = normalized;
    const isMoving = () => store.get().moving;
    const shortcuts: SdFileExplorerCommand<T>[] = [];
    if (share)
      shortcuts.push({
        title: shareLabel,
        prefixIcon: 'share',
        disabled: (item) => isMoving() || !allows(shareable, item),
        onClick: store.openShare,
      });
    if (download)
      shortcuts.push({
        title: downloadLabel,
        prefixIcon: 'download',
        disabled: (item) => isMoving() || !allows(downloadable, item),
        onClick: store.download,
      });
    const own: SdFileExplorerSelectionAction<T>[] = [];
    if (move)
      own.push({
        title: moveLabel,
        prefixIcon: <GlyphFolderInput />,
        type: 'outline',
        disabled: () => isMoving() || store.get().moveUnseen,
        onClick: store.openPicker,
      });
    if (share)
      own.push({
        title: shareLabel,
        prefixIcon: 'share',
        disabled: (items) => items.length !== 1 || !allows(shareable, items[0]!),
        onClick: ([item]) => store.openShare(item!),
      });
    if (download)
      own.push({
        title: downloadLabel,
        prefixIcon: 'download',
        disabled: (items) => !items.every((item) => allows(downloadable, item)),
        onClick: (items) => items.forEach(store.download),
      });
    return {
      ...normalized,
      shortcuts,
      moveCommand: move && {
        title: moveLabel,
        prefixIcon: <GlyphFolderInput />,
        disabled: isMoving,
        onClick: (item: SdFileExplorerItem<T>) => store.openPicker([item]),
      },
      selectionActions: usesOwnActions(normalized) ? own : (selector?.actions ?? []),
    };
  }, [option, store, shareLabel, downloadLabel, moveLabel]);

  const refusal = text('action-unavailable');
  useLayoutEffect(() => store.configure(config, refusal, onOpen), [store, config, refusal, onOpen]);
  useEffect(() => store.connect(), [store]);
  useImperativeHandle(
    ref,
    () => ({
      get transfers() {
        return store.get().transfers;
      },
      reload: store.reload,
      moveFiles: store.moveFiles,
      cancelMove: store.cancelMove,
      retryMoveRefresh: store.retryMoveRefresh,
    }),
    [store],
  );
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => store.setWidth(entry!.contentRect.width));
    observer.observe(host.current!);
    return () => observer.disconnect();
  }, [store]);
  const commandsOpen = !!state.commands;
  useEffect(() => {
    if (!commandsOpen) return;
    window.addEventListener('popstate', store.closeCommands);
    return () => window.removeEventListener('popstate', store.closeCommands);
  }, [commandsOpen, store]);

  const { current, path, keyword, view, compact, treeOpen, preview, moving, moveNote, transfers } = state;
  const autoId = option.autoId ? 'components-file-explorer-' + option.autoId : undefined;
  const buttonId = option.autoId ? 'file-explorer-' + option.autoId : undefined;
  const root = option.rootLabel || text('root');
  const folderName = path.at(-1)?.name ?? root;
  const searching = !!keyword.trim();
  const folder = state.folders.get(current);
  const content = contentState(state, config);
  const items = shownItems(state, config);
  const selected = selectedFiles(state, config);
  const isSelectable = !!activeSelector(config);
  const nodes = treeNodes(state, root, autoId);
  const label = searching ? text('search-results') : folderName;
  const place = { parentId: current };
  const uploadOff = moving || !allows(config.uploadable, place);
  const createOff = moving || !allows(config.creatable, place);
  const size = compact ? 'sm' : 'md';
  const refused = (off: boolean) =>
    off ? <span className="sd-file-explorer__hidden">{refusal}</span> : null;
  const shownColumns = useMemo(() => {
    const known = new Map<string, SdFileExplorerColumn<T>>();
    for (const column of columns ?? []) if (!known.has(column.id)) known.set(column.id, column);
    return [...known.values()];
  }, [columns]);
  const { trail, folders } = useMemo(() => {
    const entry = (name: string): SdBreadcrumbItem => ({ label: name, clickable: true });
    const list = [entry(root), ...path.map(({ name }) => entry(name))];
    return { trail: list, folders: new Map(list.map((item, index) => [item, path[index - 1] ?? null])) };
  }, [root, path]);
  const selectionKey = isSelectable
    ? selectableFiles(state, config)
        .map((item) => (state.selected.has(item.id) ? '+' : '-') + item.id)
        .join('\n')
    : null;
  /** The same object until the choice changes, so that the progress of a transfer leaves the list alone. */
  const selection = useMemo(() => {
    if (selectionKey === null) return;
    const list = selectionKey ? selectionKey.split('\n') : [];
    return {
      selectable: new Set(list.map((entry) => entry.slice(1))),
      ids: new Set(list.filter((entry) => entry.startsWith('+')).map((entry) => entry.slice(1))),
    };
  }, [selectionKey]);

  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [current, searching]);
  useEffect(() => {
    if (treeOpen) treePanel.current?.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]')?.focus();
  }, [treeOpen]);

  /** Finds a place for the focus when it was in a dialog that closed and could not go back. */
  function recoverFocus(itemId?: string) {
    const { activeElement } = document;
    const overlay = activeElement?.closest('.ant-modal, .ant-drawer:not(.ant-drawer-open)');
    const isOurs = overlay?.querySelector('[class*="sd-file-explorer"]') && !overlay.contains(host.current);
    if (activeElement && activeElement !== document.body && !isOurs) return;
    const rows = [...(host.current?.querySelectorAll<HTMLElement>('[data-item-id]') ?? [])];
    const row = rows.find((element) => element.dataset.itemId === itemId) ?? rows[0];
    (row ?? searchInput.current)?.focus({ preventScroll: true });
  }
  function clearSearch() {
    store.setKeyword('');
    searchInput.current?.focus();
  }
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== 'Escape' || event.defaultPrevented || !isInside(event)) return;
    if (moving) store.cancelMove();
    else if (keyword && event.target === searchInput.current) clearSearch();
    else if (preview) store.closePreview();
    else if (treeOpen) store.setTreeOpen(false);
    else if (keyword) clearSearch();
    else return;
    event.preventDefault();
  }

  // Files of the explorer and files of the computer.
  const [over, setOver] = useState<FolderId>();
  const [dropping, setDropping] = useState(false);
  const depth = useRef(0);
  const isMove = ({ dataTransfer }: DragEvent) => dataTransfer.types.includes(moveType);
  const isUpload = ({ dataTransfer }: DragEvent) =>
    dataTransfer.types.includes('Files') && !dataTransfer.types.includes(moveType) && store.canUpload();
  const targetOf = ({ target }: DragEvent) =>
    target instanceof Element
      ? target.closest<HTMLElement>('[data-move-target]')?.dataset.moveTarget
      : undefined;
  function endDrag() {
    store.endDrag();
    setOver(undefined);
  }
  function onDragStart(event: DragEvent<HTMLElement>) {
    if (!isInside(event)) return;
    const name = event.target instanceof Element ? event.target.closest('[data-drag]') : null;
    const token = name && store.startDrag(name.closest<HTMLElement>('[data-item-id]')?.dataset.itemId);
    if (!token) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.setData(moveType, token);
    event.dataTransfer.effectAllowed = 'move';
  }
  function onDragOver(event: DragEvent<HTMLElement>) {
    if (!isInside(event)) return;
    if (isMove(event)) {
      const target = targetOf(event);
      const fits =
        target !== undefined && !event.dataTransfer.types.includes('Files') && store.canDrop(target);
      if (fits) event.preventDefault();
      event.dataTransfer.dropEffect = fits ? 'move' : 'none';
      setOver(fits ? target || null : undefined);
    } else if (isUpload(event)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    }
  }
  function onDragEnter(event: DragEvent<HTMLElement>) {
    onDragOver(event);
    if (!isInside(event) || isMove(event) || !isUpload(event)) return;
    depth.current++;
    setDropping(true);
  }
  function onDragLeave(event: DragEvent<HTMLElement>) {
    if (!isInside(event)) return;
    const { relatedTarget } = event;
    if (!(relatedTarget instanceof Node && event.currentTarget.contains(relatedTarget))) setOver(undefined);
    // Each element inside reports its own enter and leave.
    depth.current = Math.max(0, depth.current - 1);
    if (!depth.current) setDropping(false);
  }
  function onDrop(event: DragEvent<HTMLElement>) {
    if (!isInside(event)) return;
    depth.current = 0;
    setDropping(false);
    if (isMove(event)) {
      event.preventDefault();
      const target = targetOf(event);
      const mixed = event.dataTransfer.types.includes('Files') || event.dataTransfer.files.length > 0;
      if (target !== undefined && !mixed) store.drop(event.dataTransfer.getData(moveType), target);
      endDrag();
    } else if (isUpload(event)) {
      event.preventDefault();
      store.upload(droppedFiles(event.dataTransfer));
    }
  }

  const failure = searching && config.search ? state.search?.error : folder?.error;
  const note = moveNote && ('key' in moveNote ? text(moveNote.key) : moveNote.text);
  const selectedText = text(selected.length === 1 ? 'selection.selected-one' : 'selection.selected', {
    count: '\n' + selected.length + '\n',
  }).split('\n');
  return (
    <div
      ref={host}
      className="sd-file-explorer"
      data-compact={compact || undefined}
      data-touch={touch || undefined}
      data-autoid={autoId}
      onKeyDown={onKeyDown}
      onDragStart={onDragStart}
      onDragEnd={endDrag}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <div className="sd-file-explorer__header" data-title={option.title ? '' : undefined}>
        {option.title && (
          <div className="sd-file-explorer__brand">
            <span className="sd-file-explorer__brand-icon" aria-hidden="true">
              <GlyphFolder />
            </span>
            <div>
              <div role="heading" aria-level={2} title={option.title}>
                {option.title}
              </div>
              {option.description && <div title={option.description}>{option.description}</div>}
            </div>
          </div>
        )}
        <div className="sd-file-explorer__search" role="search">
          <GlyphSearch />
          <input
            ref={searchInput}
            type="search"
            autoComplete="off"
            value={keyword}
            placeholder={text('search-placeholder')}
            aria-label={text('search-placeholder')}
            data-autoid={autoId && autoId + '-search'}
            onChange={(event) => store.setKeyword(event.target.value)}
          />
          {keyword && (
            <button
              type="button"
              aria-label={text('search-clear')}
              title={text('search-clear')}
              onClick={clearSearch}
            >
              <GlyphX />
            </button>
          )}
        </div>
        {config.upload && (
          <span className="sd-file-explorer__upload">
            <SdButton
              type="fill"
              color="primary"
              size={size}
              prefixIcon={<GlyphUpload />}
              title={compact ? undefined : text('upload')}
              tooltip={uploadOff ? refusal : compact ? text('upload') : undefined}
              disabled={uploadOff}
              autoId={buttonId && buttonId + '-upload'}
              onClick={() => fileInput.current?.click()}
            />
            {refused(uploadOff)}
            <input
              ref={fileInput}
              type="file"
              hidden
              multiple
              tabIndex={-1}
              data-autoid={autoId && autoId + '-file-input'}
              onChange={({ target }) => {
                const files = [...(target.files ?? [])];
                // The same file can be chosen again.
                target.value = '';
                store.upload(files);
              }}
            />
          </span>
        )}
      </div>

      <div role="status" className="sd-file-explorer__note" data-shown={note ? '' : undefined}>
        {note && (
          <SdInform
            color="secondary"
            hideIcon
            title={note}
            action={
              state.moveUnseen && (
                <SdButton
                  type="light"
                  color="primary"
                  size={size}
                  prefixIcon={<GlyphRefreshCw />}
                  title={text('move.retry-refresh')}
                  disabled={moving}
                  autoId={buttonId && buttonId + '-move-retry'}
                  onClick={() => void store.retryMoveRefresh()}
                />
              )
            }
          />
        )}
      </div>

      <div className="sd-file-explorer__body">
        {compact && treeOpen && (
          <div
            className="sd-file-explorer__scrim"
            aria-hidden="true"
            onClick={() => store.setTreeOpen(false)}
          />
        )}
        <div
          ref={treePanel}
          id={id + 'tree'}
          className="sd-file-explorer__sidebar"
          role="region"
          aria-label={text('folders')}
          data-open={treeOpen || undefined}
          inert={compact && !treeOpen}
        >
          <div className="sd-file-explorer__sidebar-label" aria-hidden="true">
            {text('folders')}
          </div>
          <div className="sd-file-explorer__sidebar-tree">
            <FolderTree
              nodes={nodes}
              label={text('tree-label')}
              commands={config.folderCommands}
              compact={compact}
              touch={touch}
              open={state.commands?.origin === 'tree' ? state.commands.id : undefined}
              over={over}
              onSelect={store.openFolder}
              onToggle={store.toggleFolder}
              onRetry={store.retryFolder}
              onOpenCommands={(item) => store.openCommands(item.id, 'tree')}
            />
          </div>
          {config.createFolder && (
            <div className="sd-file-explorer__sidebar-foot">
              <SdButton
                type="outline"
                color="secondary"
                size={size}
                block
                prefixIcon={<GlyphPlus />}
                title={text('new-folder')}
                tooltip={createOff ? refusal : undefined}
                disabled={createOff}
                autoId={buttonId && buttonId + '-new-folder'}
                onClick={store.openNewFolder}
              />
              {refused(createOff)}
            </div>
          )}
        </div>

        <section ref={setMain} className="sd-file-explorer__main" aria-label={label}>
          {folder?.status === 'loading' && folder.loaded && !searching && (
            <div className="sd-file-explorer__refresh" aria-hidden="true" />
          )}
          <div className="sd-file-explorer__toolbar" inert={!!preview}>
            {compact && (
              <button
                type="button"
                className="sd-file-explorer__icon-button"
                aria-expanded={treeOpen}
                aria-controls={id + 'tree'}
                aria-label={text(treeOpen ? 'close-folders' : 'open-folders')}
                data-autoid={autoId && autoId + '-menu'}
                onClick={() => store.setTreeOpen(!treeOpen)}
              >
                <GlyphMenu />
              </button>
            )}
            <div className="sd-file-explorer__path">
              <SdBreadcrumb
                items={trail}
                maxItems={compact ? 3 : 5}
                ariaLabel={text('breadcrumb')}
                onItemActivate={(item) => {
                  store.openFolder(folders.get(item) ?? null);
                  scroller.current?.focus({ preventScroll: true });
                }}
              />
            </div>
            {content === 'items' && (
              <span className="sd-file-explorer__count">{text('item-count', { count: items.length })}</span>
            )}
            <div className="sd-file-explorer__views" role="group" aria-label={text('view')}>
              {(['list', 'grid'] as const).map((name) => (
                <button
                  key={name}
                  type="button"
                  className="sd-file-explorer__icon-button"
                  aria-pressed={view === name}
                  aria-label={text('view-' + name)}
                  title={text('view-' + name)}
                  data-autoid={autoId && autoId + '-view-' + name}
                  onClick={() => store.setView(name)}
                >
                  {name === 'list' ? <GlyphList /> : <GlyphLayoutGrid />}
                </button>
              ))}
            </div>
          </div>

          <div ref={scroller} className="sd-file-explorer__scroller" tabIndex={-1} inert={!!preview}>
            {content === 'loading' && (
              <SdDataState state="loading" compact title={text(searching ? 'search-loading' : 'loading')} />
            )}
            {content === 'error' && (
              <SdDataState
                state="error"
                retryable
                title={text(searching ? 'search-error' : 'load-error')}
                message={reasonOf(failure)}
                retryLabel={text('retry')}
                onRetry={store.retry}
              />
            )}
            {content === 'empty' && (
              <SdDataState
                state="empty"
                icon={searching ? 'search-x' : 'folder-open'}
                title={searching ? text('search-empty', { keyword: keyword.trim() }) : text('empty')}
                message={!searching && config.upload ? text('empty-upload-hint') : ''}
              />
            )}
            {content === 'items' && (
              <Items<T>
                store={store}
                config={config}
                items={items as readonly SdFileExplorerItem<T>[]}
                columns={shownColumns}
                view={view}
                label={label}
                compact={compact}
                touch={touch}
                moving={moving}
                selection={selection}
                shown={preview?.item.id}
                open={state.commands && state.commands.origin !== 'tree' ? state.commands.id : undefined}
                over={over}
                autoId={autoId}
              />
            )}
          </div>
          {/* Below the list, so the first tick does not move the row under the mouse. */}
          {isSelectable && selected.length > 0 && (
            <div
              className="sd-file-explorer__selection"
              role="group"
              aria-label={text('selection.label')}
              inert={!!preview}
              data-autoid={autoId && autoId + '-selection'}
            >
              <div className="sd-file-explorer__selection-info">
                <span role="status">
                  {selectedText.map((part, index) =>
                    index === 1 ? <strong key={index}>{part}</strong> : <span key={index}>{part}</span>,
                  )}
                </span>
                <SdTooltip content={text('selection.clear')}>
                  <button
                    type="button"
                    className="sd-file-explorer__icon-button"
                    aria-label={text('selection.clear')}
                    data-autoid={autoId && autoId + '-selection-clear'}
                    onClick={() => {
                      // The band goes away with this button. The focus moves on before your onClear runs.
                      host.current
                        ?.querySelector<HTMLElement>('.sd-file-explorer__all input')
                        ?.focus({ preventScroll: true });
                      store.clearSelection();
                    }}
                  >
                    <GlyphX />
                  </button>
                </SdTooltip>
              </div>
              <Actions
                actions={config.selectionActions}
                context={selected}
                source="selector.actions"
                size={touch && !compact ? 'lg' : 'sm'}
                prominent
                autoId={buttonId && buttonId + '-selection-action'}
              />
            </div>
          )}
          {main && (
            <Preview
              store={store}
              config={config}
              preview={preview}
              container={main}
              compact={compact}
              moving={moving}
              autoId={buttonId}
              onClosed={recoverFocus}
            />
          )}
        </section>
      </div>

      {transfers.length > 0 && (
        <Transfers
          store={store}
          transfers={transfers}
          folded={state.transfersFolded}
          compact={compact}
          autoId={autoId && autoId + '-transfers'}
        />
      )}
      {dropping && (
        <div className="sd-file-explorer__drop" aria-hidden="true">
          <GlyphUpload />
          <div>{text('drop-title', { folder: folderName })}</div>
        </div>
      )}

      <CommandDrawer
        store={store}
        config={config}
        state={state}
        touch={touch}
        autoId={buttonId}
        onGone={(itemId) => {
          recoverFocus(itemId);
          store.runPressed();
        }}
      />
      <NewFolder store={store} draft={state.newFolder} folder={folderName} autoId={buttonId} />
      <Share store={store} share={state.share} autoId={buttonId} onClosed={recoverFocus} />
      <MovePicker
        store={store}
        picker={state.picker}
        nodes={nodes}
        touch={touch}
        moving={moving}
        autoId={buttonId}
        onClosed={recoverFocus}
      />
    </div>
  );
}
