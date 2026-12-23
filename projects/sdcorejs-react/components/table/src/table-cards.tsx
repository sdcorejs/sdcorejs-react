import { useSyncExternalStore, type CSSProperties, type ReactNode, type Ref } from 'react';
import {
  GlyphArrowDown,
  GlyphArrowUp,
  GlyphArrowUpDown,
  GlyphEllipsisVertical,
} from '../../icon/src/lucide.js';
import { useSdI18n } from '../../../core/index.js';
import { SdBadge } from '../../badge/index.js';
import { SdButton, SdButtonItem } from '../../button/index.js';
import { commandItem, shownCommands, tableCommands, type CommandHidden } from './table-commands.js';
import type { AggregateCells } from './table-aggregate.js';
import { sortRequest, type TableRow } from './table-data.js';
import { columnLabel, leafColumns } from './table-layout.js';
import { AggregateBlock, TreeToggle, type AggregateFormat, type TreeControls } from './table-line-cells.js';
import type { GroupLine, RowLine, TableLine } from './table-lines.js';
import type {
  SdTableColumnNormal,
  SdTableCommandNormal,
  SdTableFilterRequest,
  SdTableMobileText,
  SdTableOption,
} from './table.types.js';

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

/** Sorting for the card layout, which has no column headers. */
export function TableSort<T>({
  option,
  shown,
  request,
  update,
}: {
  option: SdTableOption<T>;
  shown: readonly SdTableColumnNormal<T>[];
  request: SdTableFilterRequest<T>;
  update: (next: SdTableFilterRequest<T>) => void;
}) {
  const { t } = useSdI18n();
  const columns = shown.filter((c) => c.sortable);
  if (!option.sort?.enable || !columns.length) return null;
  const current = columns.find((c) => c.field === request.orderBy);
  const ascending = request.orderDirection === 'ASC';
  return (
    <SdButton
      type="text"
      prefixIcon={<GlyphArrowUpDown />}
      title={
        current && request.orderDirection
          ? t('core.component.table.mobile.sort-active', {
              column: columnLabel(current),
              direction: t(
                ascending ? 'core.component.table.mobile.sort-asc' : 'core.component.table.mobile.sort-desc',
              ),
            })
          : t('core.component.table.mobile.sort')
      }
    >
      {columns.map((column) => (
        <SdButtonItem
          key={column.field}
          suffixIcon={
            column === current && request.orderDirection ? (
              ascending ? (
                <GlyphArrowUp />
              ) : (
                <GlyphArrowDown />
              )
            ) : undefined
          }
          onClick={() => update(sortRequest(request, column.field))}
        >
          {columnLabel(column)}
        </SdButtonItem>
      ))}
    </SdButton>
  );
}

export function TableCards<T>({
  option,
  lines,
  list,
  cell,
  choice,
  selected,
  label,
  hidden,
  tree,
  heading,
  handle,
  held,
  total,
  format,
}: {
  option: SdTableOption<T>;
  lines: readonly TableLine<T>[];
  list?: Ref<HTMLUListElement>;
  cell: (row: TableRow<T>, column: SdTableColumnNormal<T>) => ReactNode;
  choice?: (row: TableRow<T>) => ReactNode;
  selected: (row: TableRow<T>) => boolean;
  label: (row: TableRow<T>) => string;
  hidden: CommandHidden<T>;
  tree?: TreeControls<T>;
  heading: (line: GroupLine<T>) => ReactNode;
  /** The handle to drag a card. */
  handle?: (line: RowLine<T>) => ReactNode;
  held?: string;
  total?: AggregateCells<T>;
  format: AggregateFormat<T>;
}) {
  const { t } = useSdI18n();
  const template = option.mobile?.template;
  if (!template) return null;
  const commands = tableCommands(option);
  const columns = leafColumns(option.columns);
  const level = (value: number) => ({ '--sd-table-level': Math.min(value, 5) }) as CSSProperties;
  const data = lines.filter((line) => line.kind === 'row');
  const cards = (
    <ul className="sd-table__cards" ref={list}>
      {lines.map((line) => {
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
        const index = data.indexOf(line);
        const context = { index, selected: selected(row) };
        function slot(text?: SdTableMobileText<T>) {
          if (text === undefined) return null;
          if (typeof text === 'object') return text.text;
          const column = columns.find((c) => c.field === text);
          return column ? cell(row, column) : null;
        }
        let body: ReactNode;
        if (typeof template === 'function') body = template(item, context);
        else {
          const { title, subtitle, badge, highlight, fields } = template.data(item, context);
          body = (
            <>
              <div className="sd-table__card-line">
                <strong>{slot(title) ?? label(row)}</strong>
                {highlight && <strong className="sd-table__card-highlight">{slot(highlight)}</strong>}
              </div>
              {subtitle && <div className="sd-table__card-subtitle">{slot(subtitle)}</div>}
              {(badge || !!fields?.length) && (
                <div className="sd-table__card-fields">
                  {badge && (
                    <span>
                      {typeof badge === 'object' ? <SdBadge type="round" {...badge} /> : slot(badge)}
                    </span>
                  )}
                  {fields?.map((field) => {
                    const column = columns.find((c) => c.field === field);
                    return (
                      column && (
                        <span key={field}>
                          <span className="sd-table__card-label">{columnLabel(column)}</span>{' '}
                          {cell(row, column)}
                        </span>
                      )
                    );
                  })}
                </div>
              )}
            </>
          );
        }
        // One menu for the whole card: the commands of a group stand on their own.
        const shown = shownCommands(commands, row, hidden).flatMap((entry) =>
          entry.children
            ? entry.children.map((child) => ({ ...child, disabled: child.disabled || entry.disabled }))
            : [{ ...entry, command: entry.command as SdTableCommandNormal<T> }],
        );
        return (
          <li
            key={row.key}
            className="sd-table__card"
            data-selected={context.selected}
            data-level={tree && line.level}
            data-reorder={handle && !line.level ? row.key : undefined}
            data-held={held === row.key || undefined}
            style={level(line.level)}
          >
            {handle?.(line)}
            {tree && (
              <span className="sd-table__tree-slot">
                <TreeToggle line={line} tree={tree} label={label(row)} />
              </span>
            )}
            {choice?.(row)}
            <div className="sd-table__card-body">
              {tree && option.index?.enabled && <span className="sd-table__card-label">{line.number}</span>}
              {body}
            </div>
            {shown.length > 0 && (
              <SdButton
                type="text"
                tooltip={t('core.component.table.mobile.commands-for', { row: label(row) })}
                prefixIcon={<GlyphEllipsisVertical />}
              >
                {shown.map((entry) => commandItem(entry, item))}
              </SdButton>
            )}
          </li>
        );
      })}
    </ul>
  );
  if (!total) return cards;
  return (
    <>
      {cards}
      <div
        className="sd-table__card-summary"
        role="region"
        aria-label={t('core.component.table.mobile.summary')}
      >
        <AggregateBlock cells={total} format={format} />
      </div>
    </>
  );
}
