// Adapted from SDCoreJS Angular v19 at 085d4788d (components/file-explorer/src/components/folder-tree), MIT.
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { GlyphChevronDown, GlyphChevronRight, GlyphLoading, GlyphRefreshCw } from '../../icon/src/lucide.js';
import { Actions, CommandsButton, FileIcon, fromControl, useTexts } from './explorer-actions.js';
import { isBusy, shownActions } from './file-explorer-actions.js';
import type { SdFileExplorerCommand, SdFileExplorerItem } from './file-explorer.types.js';
import { iconName } from './file-explorer.utils.js';
import type { FolderId, TreeNode } from './file-explorer-view.js';

interface FolderTreeProps<T> {
  nodes: readonly TreeNode<T>[];
  label: string;
  commands?: readonly SdFileExplorerCommand<T>[];
  compact?: boolean;
  touch: boolean;
  /** The folder with open commands. */
  open?: string;
  /** The folder that would take the dragged files. */
  over?: FolderId;
  onSelect: (folder: SdFileExplorerItem<T> | null) => void;
  onToggle: (id: string) => void;
  onRetry: (id: FolderId) => void;
  onOpenCommands?: (folder: SdFileExplorerItem<T>) => void;
}

/** One stop for the Tab key, and the arrow keys inside. Tab goes on to the commands of the folder with the focus. */
export function FolderTree<T>({
  nodes,
  label,
  commands,
  compact,
  touch,
  open,
  over,
  onSelect,
  onToggle,
  onRetry,
  onOpenCommands,
}: FolderTreeProps<T>) {
  const { text } = useTexts();
  const id = useId();
  const list = useRef<HTMLUListElement>(null);
  const [focused, focus] = useState<string>();
  const stop = (
    nodes.find(({ key }) => key === focused) ??
    nodes.find(({ selected }) => selected) ??
    nodes[0]
  )?.key;

  function go(index: number) {
    const node = nodes[index];
    if (!node) return;
    focus(node.key);
    list.current?.querySelectorAll<HTMLElement>('[role="treeitem"]')[index]?.focus();
  }
  function onKeyDown(event: KeyboardEvent<HTMLElement>, index: number) {
    const node = nodes[index]!;
    if (fromControl(event) || event.altKey || event.ctrlKey || event.metaKey) return;
    const toggle = () => node.item && onToggle(node.item.id);
    switch (event.key) {
      case 'ArrowDown':
        go(index + 1);
        break;
      case 'ArrowUp':
        go(index - 1);
        break;
      case 'Home':
        go(0);
        break;
      case 'End':
        go(nodes.length - 1);
        break;
      case 'ArrowRight':
        if (node.expandable && !node.expanded) toggle();
        else if (node.expanded) go(index + 1);
        break;
      case 'ArrowLeft':
        if (node.expandable && node.expanded) toggle();
        else go(nodes.slice(0, index).reduce((up, { level }, at) => (level < node.level ? at : up), -1));
        break;
      case 'Enter':
      case ' ':
        onSelect(node.item);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  return (
    <ul
      ref={list}
      className="sd-file-explorer__tree"
      role="tree"
      aria-label={label}
      data-touch={touch || undefined}
    >
      {nodes.map((node, index) => {
        const { item, name, key, level, autoId } = node;
        const labelId = id + index;
        const shown = item ? shownActions(commands, item, 'folderCommands') : [];
        return (
          <li
            key={key}
            className="sd-file-explorer__node"
            role="treeitem"
            aria-labelledby={labelId}
            aria-level={level}
            aria-selected={node.selected}
            aria-expanded={node.expandable ? node.expanded : undefined}
            aria-busy={node.status === 'loading' || undefined}
            tabIndex={key === stop ? 0 : -1}
            data-commands={shown.length ? '' : undefined}
            data-over={(over !== undefined && over === (item?.id ?? null)) || undefined}
            data-move-target={item?.id ?? ''}
            data-autoid={autoId}
            onClick={(event) => {
              if (!fromControl(event)) onSelect(item);
            }}
            onKeyDown={(event) => onKeyDown(event, index)}
            onFocus={(event) => {
              if (event.target === event.currentTarget) focus(key);
            }}
          >
            {level > 1 && <span style={{ width: (level - 2) * 22 }} className="sd-file-explorer__indent" />}
            {level > 1 && !node.expandable && <span className="sd-file-explorer__toggle" />}
            {item && node.expandable && (
              <button
                type="button"
                className="sd-file-explorer__toggle"
                tabIndex={-1}
                aria-label={text(node.expanded ? 'collapse' : 'expand', { name })}
                data-autoid={autoId && autoId + '-toggle'}
                onClick={() => onToggle(item.id)}
              >
                {node.expanded ? <GlyphChevronDown /> : <GlyphChevronRight />}
              </button>
            )}
            <FileIcon name={iconName({ kind: 'folder', name }, node.expanded)} size={24} />
            <span id={labelId} className="sd-file-explorer__node-name" title={name}>
              {name}
            </span>
            {node.status === 'loading' && <GlyphLoading className="sd-file-explorer__busy" />}
            {node.status === 'error' && (
              <button
                type="button"
                className="sd-file-explorer__node-retry"
                tabIndex={-1}
                aria-label={text('retry')}
                title={text('retry')}
                onClick={() => onRetry(item?.id ?? null)}
              >
                <GlyphRefreshCw />
              </button>
            )}
            {item && commands && shown.length > 0 && !compact && (
              <span className="sd-file-explorer__node-actions" data-explorer-control="">
                <Actions
                  actions={commands}
                  context={item}
                  source="folderCommands"
                  size={touch ? 'lg' : 'sm'}
                  autoId={autoId && autoId + '-command'}
                />
              </span>
            )}
            {item && shown.length > 0 && compact && (
              <CommandsButton
                name={name}
                busy={isBusy(shown)}
                open={open === item.id}
                touch={touch}
                tabIndex={key === stop ? 0 : -1}
                autoId={autoId && autoId + '-commands'}
                onOpen={() => onOpenCommands?.(item)}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
