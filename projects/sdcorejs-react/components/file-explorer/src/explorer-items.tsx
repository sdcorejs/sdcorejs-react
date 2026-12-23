// Adapted from SDCoreJS Angular v19 at 085d4788d (components/file-explorer/src/components/item-list), MIT.
import { Checkbox } from 'antd';
import { memo, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react';
import { SdTooltip } from '../../../directives/index.js';
import { useSdDateTime } from '../../../services/date-time/index.js';
import { SdButton } from '../../button/index.js';
import { GlyphDownload, GlyphFolderInput, GlyphShare2 } from '../../icon/src/lucide.js';
import { Actions, CommandsButton, FileIcon, fromControl, useTexts } from './explorer-actions.js';
import { isBusy } from './file-explorer-actions.js';
import type { ExplorerStore } from './file-explorer-store.js';
import type { SdFileExplorerColumn, SdFileExplorerItem, SdFileExplorerView } from './file-explorer.types.js';
import {
  fileType,
  foldersFirst,
  formatBytes,
  formatDay,
  formatMoment,
  iconName,
  safeId,
} from './file-explorer.utils.js';
import {
  allows,
  commandsOf,
  drawerCommands,
  shownCommands,
  type ExplorerConfig,
  type FolderId,
} from './file-explorer-view.js';

interface ItemsProps<T> {
  store: ExplorerStore<T>;
  config: ExplorerConfig<T>;
  items: readonly SdFileExplorerItem<T>[];
  columns: readonly SdFileExplorerColumn<T>[];
  view: SdFileExplorerView;
  label: string;
  compact: boolean;
  touch: boolean;
  moving: boolean;
  /** Undefined when files cannot be selected. */
  selection?: { ids: ReadonlySet<string>; selectable: ReadonlySet<string> };
  /** The file on show beside the list. */
  shown?: string;
  /** The item with open commands. */
  open?: string;
  over?: FolderId;
  autoId?: string;
}

/** Name, day and size of an item in the language of the page. */
export function useDescribe() {
  const { text, locale } = useTexts();
  const dates = useSdDateTime();
  const now = dates.now();
  const labels = { today: text('today'), yesterday: text('yesterday') };
  return (item: SdFileExplorerItem) => ({
    type: text('type.' + fileType(item)),
    size: item.kind === 'file' ? formatBytes(item.size, locale) : '',
    day: formatDay(item.modifiedAt, now, locale, labels, dates),
    moment: formatMoment(item.modifiedAt, locale, dates),
  });
}

function ItemsBase<T>(props: ItemsProps<T>) {
  const { store, config, columns, view, compact, touch, moving, selection, shown, open, over, autoId } =
    props;
  const { text } = useTexts();
  const describe = useDescribe();
  const list = view === 'list';
  const commandSize = touch && !compact ? 'lg' : 'sm';
  const buttons = config.fileCommands ? 0 : config.shortcuts.length;
  const canMove = !!config.move;
  const canDrag = canMove && !touch;

  const rows = foldersFirst(props.items).map((item) => {
    const commands = commandsOf(item, view, config);
    const actions = compact
      ? drawerCommands(item, view, config)
      : !list || commands !== config.shortcuts
        ? shownCommands(item, view, config)
        : [];
    return { item, commands, actions, id: autoId && autoId + '-item-' + safeId(item.id) };
  });
  const menus = compact && rows.some(({ actions }) => actions.length);
  const buttonsWidth = compact ? (menus ? (touch ? 48 : 32) + 4 : 0) : buttons && buttons * 34 + 10;
  const withButtons = list && buttonsWidth > 0;

  const activate = (item: SdFileExplorerItem<T>, row: HTMLElement) => {
    if (item.kind === 'file') return store.openFile(item);
    // This row goes away with its folder. The next Tab then goes to the first item of the new one.
    row.closest<HTMLElement>('.sd-file-explorer__scroller')?.focus({ preventScroll: true });
    store.openFolder(item);
  };
  const press = (item: SdFileExplorerItem<T>) => ({
    onClick: (event: MouseEvent<HTMLElement>) => {
      if (!fromControl(event)) activate(item, event.currentTarget);
    },
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if ((event.key !== 'Enter' && event.key !== ' ') || fromControl(event)) return;
      event.preventDefault();
      activate(item, event.currentTarget);
    },
  });
  const place = (item: SdFileExplorerItem<T>, id: string | undefined) => ({
    tabIndex: 0,
    'data-item-id': item.id,
    'data-move-target': item.kind === 'folder' ? item.id : undefined,
    'data-over': (item.kind === 'folder' && over === item.id) || undefined,
    'data-shown': item.id === shown || undefined,
    'data-selected': selection?.ids.has(item.id) || undefined,
    'data-autoid': id,
  });

  const count = selection?.selectable.size ?? 0;
  const chosen = selection?.ids.size ?? 0;
  const allLabel = text('selection.select-all', { count });
  const all = selection && (
    <SdTooltip content={allLabel}>
      <Checkbox
        className="sd-file-explorer__all"
        checked={count > 0 && chosen === count}
        indeterminate={chosen > 0 && chosen < count}
        disabled={!count}
        aria-label={allLabel}
        data-autoid={autoId && autoId + '-select-all'}
        onChange={store.toggleAll}
      />
    </SdTooltip>
  );
  const choice = (item: SdFileExplorerItem<T>, id: string | undefined) =>
    selection &&
    item.kind === 'file' && (
      <Checkbox
        checked={selection.ids.has(item.id)}
        disabled={!selection.selectable.has(item.id)}
        aria-label={text('selection.select-item', { name: item.name })}
        data-autoid={id && id + '-select'}
        onChange={() => store.toggleFile(item)}
      />
    );
  const name = (item: SdFileExplorerItem<T>) => (
    <span
      className="sd-file-explorer__name"
      title={item.name}
      draggable={canDrag && item.kind === 'file'}
      data-drag={(canDrag && item.kind === 'file') || undefined}
    >
      {item.name}
    </span>
  );
  const move = (item: SdFileExplorerItem<T>) =>
    canMove &&
    !compact &&
    item.kind === 'file' && (
      <span className="sd-file-explorer__commands" data-explorer-control="">
        <SdButton
          type="text"
          size={commandSize}
          prefixIcon={<GlyphFolderInput />}
          disabled={moving}
          tooltip={text('move.to') + ': ' + item.name}
          onClick={() => store.openPicker([item])}
        />
      </span>
    );
  const commandButtons = ({ item, commands, actions, id }: (typeof rows)[number]) =>
    !compact &&
    commands !== config.shortcuts &&
    actions.length > 0 && (
      <span className="sd-file-explorer__commands" data-explorer-control="">
        <Actions
          actions={commands}
          context={item}
          source={item.kind + 'Commands'}
          size={commandSize}
          autoId={id && id + '-command'}
        />
      </span>
    );
  const menu = ({ item, actions, id }: (typeof rows)[number]) =>
    compact &&
    actions.length > 0 && (
      <CommandsButton
        name={item.name}
        busy={isBusy(actions)}
        open={open === item.id}
        touch={touch}
        autoId={id && id + '-commands'}
        onOpen={() => store.openCommands(item.id, view)}
      />
    );

  if (!list)
    return (
      <>
        {all && <div className="sd-file-explorer__grid-head">{all}</div>}
        <ul className="sd-file-explorer__grid" aria-label={props.label}>
          {rows.map((row) => {
            const { item, id } = row;
            const top = [choice(item, id), commandButtons(row), menu(row)].filter(Boolean);
            return (
              <li
                key={item.id}
                className="sd-file-explorer__card"
                aria-label={item.name + ', ' + describe(item).type}
                {...place(item, id)}
                {...press(item)}
              >
                {(selection || menus || config.fileCommands?.length || config.folderCommands?.length) && (
                  <span
                    className="sd-file-explorer__card-top"
                    data-explorer-control={top.length ? '' : undefined}
                  >
                    {choice(item, id)}
                    {commandButtons(row)}
                    {menu(row)}
                  </span>
                )}
                <span className="sd-file-explorer__thumb">
                  {item.thumbnailUrl ? (
                    <img src={item.thumbnailUrl} alt="" loading="lazy" draggable={false} />
                  ) : (
                    <FileIcon name={iconName(item)} size={48} />
                  )}
                </span>
                <span className="sd-file-explorer__card-foot">
                  {name(item)}
                  {move(item)}
                </span>
              </li>
            );
          })}
        </ul>
      </>
    );

  const template = [
    selection ? '44px' : '',
    'minmax(0, 1fr)',
    compact ? '' : '128px',
    compact ? '84px' : '88px',
    ...columns.map(({ width }) => width ?? '160px'),
    withButtons ? buttonsWidth + 'px' : '',
  ];
  const style = { gridTemplateColumns: template.filter(Boolean).join(' ') } satisfies CSSProperties;
  return (
    <div
      className="sd-file-explorer__list"
      role="table"
      aria-label={props.label}
      data-wide={columns.length ? '' : undefined}
    >
      <div role="rowgroup">
        <div className="sd-file-explorer__row sd-file-explorer__row--head" role="row" style={style}>
          {all && (
            <span role="columnheader" className="sd-file-explorer__cell sd-file-explorer__cell--choice">
              {all}
            </span>
          )}
          <span role="columnheader" className="sd-file-explorer__cell">
            {text('column.name')}
          </span>
          {!compact && (
            <span role="columnheader" className="sd-file-explorer__cell">
              {text('column.modified')}
            </span>
          )}
          <span role="columnheader" className="sd-file-explorer__cell">
            {text('column.size')}
          </span>
          {columns.map((column) => (
            <span key={column.id} role="columnheader" className="sd-file-explorer__cell">
              {column.title}
            </span>
          ))}
          {withButtons && <span role="cell" className="sd-file-explorer__cell" />}
        </div>
      </div>
      <div role="rowgroup">
        {rows.map((row, index) => {
          const { item, id } = row;
          const { size, day, moment } = describe(item);
          const isFile = item.kind === 'file';
          return (
            <div
              key={item.id}
              role="row"
              className="sd-file-explorer__row"
              style={style}
              {...place(item, id)}
              {...press(item)}
            >
              {selection && (
                <span
                  role="cell"
                  className="sd-file-explorer__cell sd-file-explorer__cell--choice"
                  data-explorer-control={isFile ? '' : undefined}
                >
                  {choice(item, id)}
                </span>
              )}
              <span role="cell" className="sd-file-explorer__cell sd-file-explorer__cell--name">
                <FileIcon name={iconName(item)} size={32} />
                {name(item)}
                {!isFile && over === item.id && (
                  <span className="sd-file-explorer__over">{text('move.confirm')}</span>
                )}
                {move(item)}
                {commandButtons(row)}
              </span>
              {!compact && (
                <span
                  role="cell"
                  className="sd-file-explorer__cell sd-file-explorer__cell--quiet"
                  title={moment}
                >
                  {day || '—'}
                </span>
              )}
              <span role="cell" className="sd-file-explorer__cell sd-file-explorer__cell--quiet">
                {size || '—'}
              </span>
              {columns.map((column) => (
                <span key={column.id} role="cell" className="sd-file-explorer__cell">
                  {column.render({ item, data: item.data, index })}
                </span>
              ))}
              {withButtons && (
                <span
                  role="cell"
                  className="sd-file-explorer__cell sd-file-explorer__cell--buttons"
                  data-explorer-control={isFile || compact ? '' : undefined}
                >
                  {menu(row)}
                  {!compact && isFile && config.share && (
                    <SdButton
                      type="text"
                      size="sm"
                      prefixIcon={<GlyphShare2 />}
                      tooltip={text('share-item', { name: item.name })}
                      disabled={moving || !allows(config.shareable, item)}
                      autoId={id && id + '-share'}
                      onClick={() => store.openShare(item)}
                    />
                  )}
                  {!compact && isFile && config.download && (
                    <SdButton
                      type="text"
                      size="sm"
                      prefixIcon={<GlyphDownload />}
                      tooltip={text('download-item', { name: item.name })}
                      disabled={moving || !allows(config.downloadable, item)}
                      autoId={id && id + '-download'}
                      onClick={() => store.download(item)}
                    />
                  )}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
/** Files and folders as a list or a grid. The progress of a transfer does not draw them again. */
export const Items = memo(ItemsBase) as typeof ItemsBase;
