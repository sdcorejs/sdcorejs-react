// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/components/mobile-cards), MIT.
import {
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import { GlyphChevronDown, GlyphChevronRight, GlyphChevronUp, GlyphEllipsis } from '../../icon/src/lucide.js';
import { useSdI18n } from '../../../core/index.js';
import { SdBadge } from '../../badge/index.js';
import { glyph } from '../../icon/src/glyph.js';
import { SdButton } from '../../button/index.js';
import { cardView, autoView, type cardTemplate, type CardView } from './mobile-card.js';
import type { AggregateCells } from './table-aggregate.js';
import { SafeHtml } from './table-cell-content.js';
import { shownCommands, tableCommands, type CommandHidden, type ShownCommand } from './table-commands.js';
import type { TableRow } from './table-data.js';
import { columnLabel } from './table-layout.js';
import { AggregateBlock, TreeToggle, type AggregateFormat, type TreeControls } from './table-line-cells.js';
import type { GroupLine, RowLine, TableLine } from './table-lines.js';
import { TableSheet, useSheet } from './table-sheet.js';
import type { SdTableColumnNormal, SdTableCommandNormal, SdTableOption } from './table.types.js';
import type { RowDetails } from './use-table-expand.js';

const phone = '(max-width: 640px)';
function subscribe(change: () => void) {
  const media = window.matchMedia?.(phone);
  media?.addEventListener('change', change);
  return () => media?.removeEventListener('change', change);
}
/** The server and the first client render use the wide layout. */
export function usePhone() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(phone).matches ?? false,
    () => false,
  );
}

type Cell<T> = (row: TableRow<T>, column: SdTableColumnNormal<T>) => ReactNode;
/** Title and badge, one line below, then the fields in two columns. */
function CardBody<T>({
  view,
  row,
  label,
  cell,
  autoId,
}: {
  view: CardView<T>;
  row: TableRow<T>;
  label: string;
  cell: Cell<T>;
  autoId?: string;
}) {
  const { t } = useSdI18n();
  const [open, setOpen] = useState(false);
  const { title, subtitle, badge, fields, highlight, most } = view;
  const text = (slot: CardView<T>['title']) => slot && ('text' in slot ? slot.text : cell(row, slot.column));
  const more = fields.length - most;
  return (
    <>
      <div className="sd-table__card-head">
        <strong>{text(title) ?? label}</strong>
        {badge && ('data' in badge ? <SdBadge type="round" {...badge.data} /> : cell(row, badge.column))}
      </div>
      {subtitle && <div className="sd-table__card-subtitle">{text(subtitle)}</div>}
      {fields.length > 0 && (
        <dl className="sd-table__card-fields">
          {(open ? fields : fields.slice(0, most)).map((column, index) => (
            <div key={column.field} data-highlight={(highlight && !index) || undefined}>
              <dt>{columnLabel(column)}</dt>
              <dd>{cell(row, column)}</dd>
            </div>
          ))}
        </dl>
      )}
      {more > 0 && (
        <button
          type="button"
          className="sd-table__card-more"
          aria-expanded={open}
          data-autoid={autoId && autoId + '-more'}
          onClick={() => setOpen(!open)}
        >
          {open ? <GlyphChevronUp aria-hidden="true" /> : <GlyphChevronDown aria-hidden="true" />}
          {open
            ? t('core.component.table.mobile.show-less')
            : t('core.component.table.mobile.more-fields', { count: more })}
        </button>
      )}
    </>
  );
}

/** The commands of a row in a sheet. A group has its title above its commands. */
function CommandList<T>({
  item,
  commands,
  run,
  autoId,
}: {
  item: T;
  commands: readonly ShownCommand<T>[];
  run: (command: SdTableCommandNormal<T>) => void;
  autoId?: string;
}) {
  const button = ({ id, title, icon, disabled, command }: Omit<ShownCommand<T>, 'children'>) => {
    const single = command as SdTableCommandNormal<T>;
    const html = single.htmlTemplate?.(item);
    return (
      <button
        key={id}
        type="button"
        className="sd-table-sheet__item"
        disabled={disabled}
        data-color={single.color}
        data-autoid={autoId && autoId + '-' + id}
        onClick={() => run(single)}
      >
        {!html && (
          <span className="sd-table-sheet__item-icon" aria-hidden="true">
            {glyph(icon, command.fontSet) ?? <GlyphChevronRight />}
          </span>
        )}
        <span className="sd-table-sheet__item-text">{html ? <SafeHtml html={html} /> : title}</span>
      </button>
    );
  };
  return (
    <div className="sd-table-sheet__list">
      {commands.map(({ children, ...command }) =>
        children ? (
          <section key={command.id} aria-label={command.title} className="sd-table-sheet__group">
            <h3>{command.title}</h3>
            {children.map((child) => button({ ...child, disabled: child.disabled || command.disabled }))}
          </section>
        ) : (
          button(command)
        ),
      )}
    </div>
  );
}

// A tap on one of these is not a tap on the card.
const controls =
  'a[href], button, input, select, textarea, summary, label, [contenteditable], [role="button"], [tabindex]:not([tabindex="-1"]), .sd-table__details';
/** Taps on the card itself: not on a control inside, not the end of a scroll, and not while text is selected. */
function useCardTap() {
  const start = useRef<{ x: number; y: number; moved: boolean }>(undefined);
  return (tap: () => void) => ({
    onPointerDown: ({ clientX: x, clientY: y }: { clientX: number; clientY: number }) => {
      start.current = { x, y, moved: false };
    },
    onPointerMove: ({ clientX, clientY }: { clientX: number; clientY: number }) => {
      const from = start.current;
      if (from && Math.hypot(clientX - from.x, clientY - from.y) > 8) from.moved = true;
    },
    onClick: ({ target, currentTarget }: MouseEvent<HTMLElement>) => {
      const selected = window.getSelection();
      if (
        start.current?.moved ||
        // A portal of the card reports its clicks here too.
        !currentTarget.contains(target as Node) ||
        ((target as Element).closest(controls) &&
          currentTarget.contains((target as Element).closest(controls))) ||
        (selected?.toString() && currentTarget.contains(selected.anchorNode))
      )
        return;
      tap();
    },
  });
}

export interface TableCardsProps<T> {
  option: SdTableOption<T>;
  template: NonNullable<ReturnType<typeof cardTemplate<T>>>;
  /** The columns on screen. */
  shown: readonly SdTableColumnNormal<T>[];
  lines: readonly TableLine<T>[];
  owner: RefObject<HTMLElement | null>;
  list?: Ref<HTMLUListElement>;
  autoId: string;
  /** Accessible name of the list. */
  name?: string;
  cell: Cell<T>;
  choice?: (row: TableRow<T>) => ReactNode;
  selected: (row: TableRow<T>) => boolean;
  /** Rows are selected, so a tap selects as well. */
  selecting: boolean;
  select?: (row: TableRow<T>) => void;
  label: (row: TableRow<T>) => string;
  hidden: CommandHidden<T>;
  onError: (error: unknown) => void;
  details?: (row: TableRow<T>) => RowDetails;
  tree?: TreeControls<T>;
  heading: (line: GroupLine<T>) => ReactNode;
  /** The handle to drag a card. */
  handle?: (line: RowLine<T>) => ReactNode;
  held?: string;
  rowStyle?: (line: RowLine<T>) => CSSProperties | undefined;
  format: AggregateFormat<T>;
}
export function TableCards<T>({
  option,
  template,
  shown,
  lines,
  owner,
  list,
  autoId,
  name,
  cell,
  choice,
  selected,
  selecting,
  select,
  label,
  hidden,
  onError,
  details,
  tree,
  heading,
  handle,
  held,
  rowStyle,
  format,
}: TableCardsProps<T>) {
  const { t } = useSdI18n();
  const sheet = useSheet(owner);
  const [active, setActive] = useState<TableRow<T>>();
  const tap = useCardTap();
  const commands = tableCommands(option);
  const level = (value: number) => ({ '--sd-table-level': Math.min(value, 5) }) as CSSProperties;
  const data = lines.filter((line) => line.kind === 'row');
  const open = active && data.some(({ row }) => row === active) ? active : undefined;
  const automatic = template === 'auto' ? autoView(shown, option.rowKey) : undefined;
  const key = (row: TableRow<T>) => row.key.slice(row.key.indexOf(':') + 1);
  const cardId = (row: TableRow<T>) => (autoId ? autoId + '-mobile-row-' + key(row) : undefined);
  function show(row: TableRow<T>) {
    setActive(row);
    sheet.show();
  }
  function run(command: SdTableCommandNormal<T>) {
    if (!open) return;
    // A command can open a dialog or another page. The sheet is gone by then.
    sheet.hide(() => {
      void (async () => command.click(open.item))().catch(onError);
    }, true);
  }
  return (
    <>
      <ul className="sd-table__cards" ref={list} aria-label={name}>
        {lines.map((line) => {
          if (line.kind === 'skeleton') return null;
          if (line.kind === 'group')
            return (
              <li key={line.key} className="sd-table__card-group">
                {heading(line)}
              </li>
            );
          if (line.kind === 'subtotal')
            return (
              <li key={line.key} className="sd-table__card-summary" style={level(line.level)}>
                <AggregateBlock cells={line.cells} format={format} />
              </li>
            );
          const { row } = line;
          const { item } = row;
          const id = cardId(row);
          const context = { index: data.indexOf(line), selected: selected(row) };
          const view =
            automatic ??
            (typeof template === 'object'
              ? cardView(option, shown, () => template.data(item, context))
              : undefined);
          const own = commands.length ? shownCommands(commands, row, hidden) : [];
          const block = details?.(row);
          const style = rowStyle?.(line);
          return (
            <li
              key={row.key}
              className="sd-table__card"
              data-autoid={id}
              data-selected={context.selected}
              data-active={(sheet.open && open === row) || undefined}
              data-level={tree && line.level}
              data-reorder={handle && !line.level ? row.key : undefined}
              data-held={held === row.key || undefined}
              style={style ? { ...level(line.level), ...style } : level(line.level)}
              {...tap(() => {
                if (selecting || !commands.length) select?.(row);
                else if (own.length) show(row);
              })}
            >
              {handle?.(line)}
              {tree && (
                <span className="sd-table__tree-slot">
                  <TreeToggle line={line} tree={tree} label={label(row)} />
                </span>
              )}
              {choice?.(row)}
              <div className="sd-table__card-body">
                {tree && (
                  <span className="sd-table__live">
                    {t('core.component.table.mobile.level', { level: line.level + 1 })}
                  </span>
                )}
                {tree && option.index?.enabled && <span className="sd-table__card-label">{line.number}</span>}
                {view ? (
                  <CardBody view={view} row={row} label={label(row)} cell={cell} autoId={id} />
                ) : (
                  typeof template === 'function' && template(item, context)
                )}
                {block?.button && (
                  <button
                    type="button"
                    className="sd-table__card-more"
                    aria-expanded={block.button.open}
                    aria-label={block.button.label}
                    aria-busy={block.button.loading || undefined}
                    disabled={block.button.disabled || block.button.loading}
                    data-autoid={block.button.autoId}
                    onClick={block.button.toggle}
                  >
                    {block.button.open ? (
                      <GlyphChevronUp aria-hidden="true" />
                    ) : (
                      <GlyphChevronDown aria-hidden="true" />
                    )}
                    {t('core.component.table.mobile.details')}
                  </button>
                )}
                {block?.content && <div className="sd-table__details">{block.content}</div>}
              </div>
              {own.length > 0 && !selecting && (
                <SdButton
                  type="text"
                  tooltip={t('core.component.table.mobile.commands-for', { row: label(row) })}
                  prefixIcon={<GlyphEllipsis />}
                  autoId={id && id + '-commands'}
                  onClick={() => show(row)}
                />
              )}
            </li>
          );
        })}
      </ul>
      {commands.length > 0 && (
        <TableSheet
          sheet={sheet}
          title={t('core.component.table.mobile.row-commands', { row: active ? label(active) : '' })}
          autoId={autoId && autoId + '-mobile-commands'}
        >
          {open && (
            <CommandList
              item={open.item}
              commands={shownCommands(commands, open, hidden)}
              run={run}
              autoId={autoId && autoId + '-mobile'}
            />
          )}
        </TableSheet>
      )}
    </>
  );
}

/** Totals below the cards, each with the title of its column. */
export function CardTotals<T>({ cells, format }: { cells: AggregateCells<T>; format: AggregateFormat<T> }) {
  const { t } = useSdI18n();
  return (
    <div
      className="sd-table__card-summary"
      role="group"
      aria-label={t('core.component.table.mobile.summary')}
    >
      <AggregateBlock cells={cells} format={format} />
    </div>
  );
}
/** `footer` of the columns below the cards. */
export function CardFooter<T>({
  columns,
  items,
}: {
  columns: readonly SdTableColumnNormal<T>[];
  items: T[];
}) {
  const { t } = useSdI18n();
  return (
    <div
      className="sd-table__card-summary"
      role="group"
      aria-label={t('core.component.table.mobile.summary')}
    >
      {columns.map(
        (column) =>
          column.footer && (
            <span key={column.field}>
              <span className="sd-table__card-label">{columnLabel(column)}</span>{' '}
              {column.footer({ items, column })}
            </span>
          ),
      )}
    </div>
  );
}
