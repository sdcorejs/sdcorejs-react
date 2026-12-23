// Adapted from SDCoreJS Angular v19 at 085d4788d (components/file-explorer), MIT.
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { SdUtilities } from '../../../utilities/extensions/index.js';
import { SdButton } from '../../button/index.js';
import { glyph } from '../../icon/src/glyph.js';
import { GlyphCopy, GlyphLoading, GlyphRefreshCw } from '../../icon/src/lucide.js';
import { SdInform } from '../../inform/index.js';
import { SdModal } from '../../modal/index.js';
import { SdSideDrawer } from '../../side-drawer/index.js';
import { FileIcon, Hidden, useTexts } from './explorer-actions.js';
import { useDescribe } from './explorer-items.js';
import { useLast } from './explorer-preview.js';
import { FolderTree } from './explorer-tree.js';
import type { ShownGroup, ShownLeaf } from './file-explorer-actions.js';
import type { ExplorerStore } from './file-explorer-store.js';
import type { SdFileExplorerItem } from './file-explorer.types.js';
import { iconName } from './file-explorer.utils.js';
import {
  commandItem,
  drawerCommands,
  type ExplorerConfig,
  type ExplorerState,
  type FolderId,
  type ShareLink,
  type TreeNode,
} from './file-explorer-view.js';

interface DialogProps<T> {
  store: ExplorerStore<T>;
  autoId?: string;
}

export function NewFolder<T>({
  store,
  folder,
  autoId,
  ...props
}: DialogProps<T> & { folder: string; draft: ExplorerState<T>['newFolder'] }) {
  const { text } = useTexts();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [draft, forget] = useLast(props.draft);
  if (!draft) return null;
  const failed = draft.failed === null ? '' : draft.failed || text('create-folder-error');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void store.createFolder();
  };
  return (
    <SdModal
      open={!!props.draft}
      onOpenChange={(open) => !open && store.closeNewFolder()}
      onClosed={forget}
      title={text('new-folder-title', { folder })}
      width="sx"
      enableBackdropClose
      initialFocusRef={input}
      autoId={autoId && autoId + '-folder-dialog'}
      footer={
        <>
          <SdButton type="text" title={text('cancel')} onClick={store.closeNewFolder} />
          <SdButton
            type="fill"
            color="primary"
            title={text('create')}
            disabled={!draft?.name.trim()}
            loading={draft?.sending}
            autoId={autoId && autoId + '-folder-submit'}
            onClick={() => void store.createFolder()}
          />
        </>
      }
    >
      <form className="sd-file-explorer-form" noValidate onSubmit={submit}>
        <label htmlFor={id}>{text('new-folder-name')}</label>
        <input
          ref={input}
          id={id}
          autoComplete="off"
          maxLength={255}
          value={draft?.name ?? ''}
          aria-invalid={!!failed || undefined}
          aria-describedby={failed ? id + 'error' : undefined}
          data-autoid={autoId && autoId + '-folder-name'}
          onChange={(event) => store.nameFolder(event.target.value)}
        />
        {failed && (
          <div id={id + 'error'}>
            <SdInform color="error" hideIcon title={failed} />
          </div>
        )}
      </form>
    </SdModal>
  );
}

function Link({
  link,
  autoId,
  copied,
  onCopied,
}: {
  link: ShareLink;
  autoId?: string;
  copied: Copied;
  onCopied: (copied: Copied) => void;
}) {
  const { text } = useTexts();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  if (link.status === 'loading')
    return (
      <div className="sd-file-explorer-form__note" role="status">
        <GlyphLoading />
        {text('share.loading')}
      </div>
    );
  if (link.status === 'error')
    return <SdInform color="error" hideIcon live title={link.reason || text('share.error')} />;
  async function copy() {
    try {
      await SdUtilities.copyToClipboard((link as { url: string }).url);
      onCopied('copied');
    } catch {
      // Without a secure address there is no clipboard. The old command may work, and the user can always copy it.
      input.current?.focus();
      input.current?.select();
      let done = false;
      try {
        done = document.execCommand('copy');
      } catch {
        // The browser knows no such command.
      }
      onCopied(done ? 'copied' : 'manual');
    }
  }
  return (
    <div className="sd-file-explorer-form">
      <label htmlFor={id}>{text('share.link')}</label>
      <div className="sd-file-explorer-form__line">
        <input
          ref={input}
          id={id}
          readOnly
          value={link.url}
          aria-describedby={id + 'note'}
          data-autoid={autoId && autoId + '-share-link'}
          onFocus={(event) => event.target.select()}
        />
        <Focused>
          <SdButton
            type="fill"
            color="primary"
            prefixIcon={<GlyphCopy />}
            title={text(copied === 'copied' ? 'share.copied' : 'share.copy')}
            autoId={autoId && autoId + '-share-copy'}
            onClick={() => void copy()}
          />
        </Focused>
      </div>
      <div id={id + 'note'} className="sd-file-explorer-form__hint" role="status">
        {copied && text(copied === 'copied' ? 'share.copied' : 'share.copy-manual')}
      </div>
    </div>
  );
}
type Copied = 'copied' | 'manual' | undefined;
/** Takes the focus when it appears, so that Enter copies the link. */
function Focused({ children }: { children: ReactNode }) {
  const host = useRef<HTMLSpanElement>(null);
  useEffect(() => host.current?.querySelector('button')?.focus(), []);
  return <span ref={host}>{children}</span>;
}

export function Share<T>({
  store,
  autoId,
  onClosed,
  ...props
}: DialogProps<T> & { share: ExplorerState<T>['share']; onClosed: (itemId: string) => void }) {
  const { text } = useTexts();
  const [share, forget] = useLast(props.share);
  const [copy, setCopy] = useState<{ of: ShareLink; result: Copied }>();
  if (!share) return null;
  const { item, link } = share;
  return (
    <SdModal
      open={!!props.share}
      onOpenChange={(open) => !open && store.closeShare()}
      onClosed={() => {
        onClosed(item.id);
        forget();
      }}
      title={text('share.title', { name: item.name })}
      width="sx"
      enableBackdropClose
      autoId={autoId && autoId + '-share-dialog'}
      footer={
        <>
          <SdButton type="text" title={text('close')} onClick={store.closeShare} />
          {link.status === 'error' && (
            <SdButton
              type="outline"
              color="primary"
              prefixIcon={<GlyphRefreshCw />}
              title={text('retry')}
              onClick={store.retryShare}
            />
          )}
        </>
      }
    >
      <Link
        link={link}
        autoId={autoId}
        copied={copy?.of === link ? copy.result : undefined}
        onCopied={(result) => setCopy({ of: link, result })}
      />
    </SdModal>
  );
}

export function MovePicker<T>({
  store,
  nodes,
  touch,
  moving,
  autoId,
  onClosed,
  ...props
}: DialogProps<T> & {
  onClosed: (itemId: string | undefined) => void;
  picker: ExplorerState<T>['picker'];
  nodes: readonly TreeNode<T>[];
  touch: boolean;
  moving: boolean;
}) {
  const { text } = useTexts();
  const [picker, forget] = useLast(props.picker);
  if (!picker) return null;
  const target: FolderId = picker.target?.id ?? null;
  const ready = !!props.picker && store.canPick();
  return (
    <SdModal
      open={!!props.picker}
      onOpenChange={(open) => !open && store.closePicker()}
      onClosed={() => {
        onClosed(picker.items[0]?.id);
        forget();
      }}
      title={text('move.to')}
      width="sx"
      enableBackdropClose
      autoId={autoId && autoId + '-move-dialog'}
      footer={
        <>
          <SdButton type="text" title={text('cancel')} onClick={store.closePicker} />
          <SdButton
            type="fill"
            color="primary"
            title={text('move.confirm')}
            disabled={!ready && !moving}
            loading={moving}
            autoId={autoId && autoId + '-move-submit'}
            // A click without a pointer comes from the keyboard.
            onClick={(event) => void store.movePicked(event.detail === 0 ? 'keyboard' : 'menu')}
          />
        </>
      }
    >
      <div className="sd-file-explorer__picker">
        <FolderTree
          nodes={nodes.map((node) => ({ ...node, selected: (node.item?.id ?? null) === target }))}
          label={text('folders')}
          touch={touch}
          onSelect={store.pickTarget}
          onToggle={store.toggleFolder}
          onRetry={store.retryFolder}
        />
        {!ready && !moving && (
          <SdInform type="tip" color="secondary" hideIcon title={text('move.destination-tip')} />
        )}
      </div>
    </SdModal>
  );
}

type Leaf<T> = ShownLeaf<SdFileExplorerItem<T>>;
type Group<T> = ShownGroup<SdFileExplorerItem<T>>;
/** The commands of one item on a narrow layout. */
export function CommandDrawer<T>({
  store,
  config,
  state,
  touch,
  autoId,
  onGone,
}: DialogProps<T> & {
  config: ExplorerConfig<T>;
  state: ExplorerState<T>;
  touch: boolean;
  /** The drawer is gone. The command can run. */
  onGone: (itemId: string) => void;
}) {
  const { text } = useTexts();
  const describe = useDescribe();
  const id = useId();
  const item = commandItem(state, config);
  const now = item && state.commands ? { item, origin: state.commands.origin } : null;
  const [last, keep] = useState(now);
  if (now && (now.item !== last?.item || now.origin !== last.origin)) keep(now);
  const shown = now ?? last;
  if (!shown) return null;
  const actions = drawerCommands(shown.item, shown.origin, config);
  const { type, size } = describe(shown.item);
  const prefix = autoId && autoId + '-commands';

  const command = (action: Leaf<T>, group?: Group<T>) => (
    <button
      key={action.key}
      type="button"
      className="sd-file-explorer-commands__command"
      disabled={action.disabled || action.loading || group?.disabled || group?.loading}
      data-color={action.color}
      data-autoid={prefix && [prefix, group?.key, action.key].filter(Boolean).join('-')}
      onClick={() => store.press(action, group)}
    >
      {action.loading ? <GlyphLoading /> : glyph(action.prefixIcon, action.fontSet)}
      <span>{action.label}</span>
      {action.loading ? <Hidden>{text('action-loading')}</Hidden> : glyph(action.suffixIcon, action.fontSet)}
    </button>
  );
  return (
    <SdSideDrawer
      open={!!now}
      onOpenChange={(open) => !open && store.closeCommands()}
      onClosed={() => {
        onGone(shown.item.id);
        keep(null);
      }}
      width="min(400px, calc(100vw - 56px))"
      title={shown.item.name}
      autoId={prefix}
    >
      <div className="sd-file-explorer-commands" data-touch={touch || undefined}>
        <div className="sd-file-explorer-commands__about">
          <FileIcon name={iconName(shown.item)} size={24} />
          {[type, size].filter(Boolean).join(' · ')}
        </div>
        {actions.map((action) => {
          if (!action.children) return command(action);
          const label = id + action.key;
          return (
            <div
              key={action.key}
              className="sd-file-explorer-commands__group"
              role="group"
              aria-labelledby={label}
              aria-disabled={action.disabled || undefined}
              aria-busy={action.loading || undefined}
            >
              <div id={label} className="sd-file-explorer-commands__heading">
                {action.loading && <GlyphLoading />}
                {action.label}
                {action.loading && <Hidden>{` (${text('action-loading')})`}</Hidden>}
              </div>
              {action.children.map((child) => command(child, action))}
            </div>
          );
        })}
      </div>
    </SdSideDrawer>
  );
}
