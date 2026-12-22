import { useSyncExternalStore, type ReactNode } from 'react';
import {
  GlyphArrowDown,
  GlyphArrowUp,
  GlyphArrowUpDown,
  GlyphEllipsisVertical,
} from '../../icon/src/lucide.js';
import { useSdI18n } from '../../../core/index.js';
import { SdBadge } from '../../badge/index.js';
import { SdButton, SdButtonItem } from '../../button/index.js';
import { shownCommands, tableCommands, type CommandHidden } from './table-commands.js';
import { sortRequest, type TableRow } from './table-data.js';
import { columnLabel, leafColumns } from './table-layout.js';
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
  rows,
  cell,
  choice,
  selected,
  label,
  hidden,
}: {
  option: SdTableOption<T>;
  rows: TableRow<T>[];
  cell: (row: TableRow<T>, column: SdTableColumnNormal<T>) => ReactNode;
  choice?: (row: TableRow<T>, index: number) => ReactNode;
  selected: (row: TableRow<T>) => boolean;
  label: (row: TableRow<T>, index: number) => string;
  hidden: CommandHidden<T>;
}) {
  const { t } = useSdI18n();
  const template = option.mobile?.template;
  if (!template) return null;
  const commands = tableCommands(option);
  const columns = leafColumns(option.columns);
  return (
    <ul className="sd-table__cards">
      {rows.map((row, index) => {
        const { item } = row;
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
                <strong>{slot(title) ?? label(row, index)}</strong>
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
          <li key={row.key} className="sd-table__card" data-selected={context.selected}>
            {choice?.(row, index)}
            <div className="sd-table__card-body">{body}</div>
            {shown.length > 0 && (
              <SdButton
                type="text"
                tooltip={t('core.component.table.mobile.commands-for', { row: label(row, index) })}
                prefixIcon={<GlyphEllipsisVertical />}
              >
                {shown.map(({ id, command, title, icon, disabled }) => (
                  <SdButtonItem
                    key={id}
                    prefixIcon={icon}
                    fontSet={command.fontSet}
                    color={command.color}
                    disabled={disabled}
                    onClick={() => command.click(item)}
                  >
                    {title}
                  </SdButtonItem>
                ))}
              </SdButton>
            )}
          </li>
        );
      })}
    </ul>
  );
}
