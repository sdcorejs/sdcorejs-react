import { Button, type TableColumnType } from 'antd';
import { GlyphArrowDown, GlyphArrowUp, GlyphFunnel, GlyphFunnelFilled } from '../../icon/src/lucide.js';
import type { SdI18n } from '../../../core/index.js';
import { booleanText, columnLabel, fieldValue, sortRequest, type TableRow } from './table-data.js';
import type { SdTableColumn, SdTableCommand, SdTableFilterRequest, SdTableOption } from './table.types.js';
import { ColumnFilterControl } from './filter/filter-controls.js';
import { hasActiveColumnFilter } from './filter/filter-request.js';
import type { TableFilterSession } from './filter/use-table-filter.js';

/** Labels of `values` / `lazy-values` cells, by column field and value. */
export type CellLabels = ReadonlyMap<string, ReadonlyMap<unknown, string>>;
export interface CellContext {
  toFormat: (value: unknown, format: string) => string;
  labels?: CellLabels;
}

function display<T>(
  row: TableRow<T>,
  column: SdTableColumn<T>,
  value: unknown,
  number: Intl.NumberFormat,
  context?: CellContext,
) {
  if (row.display.has(column.field)) return row.display.get(column.field);
  if (value == null || value === '') return '';
  if (column.type === 'boolean')
    return booleanText(column, value === true || value === 1 || value === 'true');
  if (column.type === 'number' && typeof value === 'number') return number.format(value);
  if (context && (column.type === 'date' || column.type === 'datetime' || column.type === 'time')) {
    const format =
      column.type === 'date' ? 'dd/MM/yyyy' : column.type === 'time' ? 'HH:mm:ss' : 'dd/MM/yyyy HH:mm:ss';
    return context.toFormat(value, format) || String(value);
  }
  if (column.type === 'values' || column.type === 'lazy-values') {
    const own = context?.labels?.get(column.field);
    const { valueField, displayField } = column.option;
    const items = column.type === 'values' && Array.isArray(column.option.items) ? column.option.items : [];
    return (Array.isArray(value) ? value : [value])
      .filter((item) => item !== null && item !== undefined && item !== '')
      .map((item) => {
        const key = item && typeof item === 'object' ? fieldValue(item, valueField) : item;
        const match = items.find((option) => fieldValue(option, valueField) === key);
        return match ? String(fieldValue(match, displayField)) : (own?.get(key) ?? String(key));
      })
      .join(', ');
  }
  return String(value);
}

/** One renderer for the cells of the table and the slots of a phone card. */
export function cellRenderer<T>({ locale }: SdI18n, autoId: string, context?: CellContext) {
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 20 });
  return (row: TableRow<T>, column: SdTableColumn<T>) => {
    const item = row.item;
    if (column.cell?.templateRef) return column.cell.templateRef({ item, column, autoId });
    const value = fieldValue(item, column.field);
    const content = display(row, column, value, number, context);
    const tooltip = column.tooltip?.(value, item);
    return column.click ? (
      <Button
        type="link"
        className="sd-table__link"
        title={tooltip}
        onClick={() => column.click?.(value, item)}
      >
        {content}
      </Button>
    ) : (
      <span title={tooltip}>{content}</span>
    );
  };
}

export function commandState<T>({ hidden, disabled, title }: SdTableCommand<T>, item: T) {
  return {
    hidden: typeof hidden === 'function' ? hidden(item) : hidden,
    disabled: typeof disabled === 'function' ? disabled(item) : disabled,
    title: typeof title === 'function' ? title(item) : title,
  };
}

/** Header filters: controls under the titles (search bar), or an icon that opens the chip (query bar). */
export interface HeaderFilters {
  session: TableFilterSession;
  view: 'search-bar' | 'query-bar' | 'mobile';
  /** Column field → chip key, on the query bar. */
  columnKeys?: ReadonlyMap<string, string>;
  /** Chip keys that filter. */
  activeKeys?: ReadonlySet<string>;
  openField?: (key: string) => void;
}

export function tableColumns<T>(
  option: SdTableOption<T>,
  request: SdTableFilterRequest<T>,
  update: (next: SdTableFilterRequest<T>) => void,
  i18n: SdI18n,
  autoId: string,
  total?: number,
  filters?: HeaderFilters,
  context?: CellContext,
) {
  const { t } = i18n;
  const cell = cellRenderer<T>(i18n, autoId, context);
  const columns: TableColumnType<TableRow<T>>[] = [];
  const session = filters?.session;
  const showFilter =
    !!session &&
    filters?.view === 'search-bar' &&
    !option.filter?.disabled &&
    option.filter?.hideInlineFilter !== true &&
    !(
      option.filter?.hideInlineFilter === 'auto' &&
      total !== undefined &&
      total <= 10 &&
      !hasActiveColumnFilter(
        session.draft.columnFilter,
        option.columns as unknown as SdTableColumn[],
        session.draft.columnOperator,
      )
    );
  const showIcon = !!session && filters?.view === 'query-bar' && !option.filter?.disabled;
  for (const column of option.columns) {
    if (column.hidden || column.invisible) continue;
    const { field, title } = column;
    const label = columnLabel(column);
    const header = typeof title === 'object' && title.templateRef ? title.templateRef({ column }) : label;
    const align = column.align ?? (column.type === 'number' ? 'right' : 'left');
    const sortable = option.sort?.enable && column.sortable;
    const direction = request.orderBy === field ? request.orderDirection : undefined;
    const ariaSort = direction === 'ASC' ? 'ascending' : direction === 'DESC' ? 'descending' : 'none';
    const filterLabel = t('core.component.table.filter-by', { title: label });
    const chipKey = showIcon ? filters?.columnKeys?.get(field) : undefined;
    const filtering = !!chipKey && !!filters?.activeKeys?.has(chipKey);
    columns.push({
      key: 'field:' + field,
      width: column.width,
      align,
      fixed: column.fixed ? 'start' : undefined,
      onHeaderCell: () => ({ 'aria-sort': sortable ? ariaSort : undefined }),
      title: (
        <div className="sd-table__heading" data-align={align}>
          {sortable ? (
            <button
              type="button"
              className="sd-table__sort"
              data-direction={direction}
              onClick={() => update(sortRequest(request, field))}
            >
              {header}
              {direction === 'DESC' ? (
                <GlyphArrowDown aria-hidden="true" />
              ) : (
                <GlyphArrowUp aria-hidden="true" />
              )}
            </button>
          ) : (
            header
          )}
          {chipKey && (
            <button
              type="button"
              className="sd-table__filter-trigger"
              aria-label={filterLabel}
              aria-haspopup="dialog"
              data-active={filtering || undefined}
              data-autoid={autoId ? autoId + '-filter-' + field : undefined}
              onClick={() => filters?.openField?.(chipKey)}
            >
              {filtering ? <GlyphFunnelFilled aria-hidden="true" /> : <GlyphFunnel aria-hidden="true" />}
            </button>
          )}
          {showFilter && session && !column.filter?.disabled && !column.hidden && (
            <ColumnFilterControl
              session={session}
              column={column as unknown as SdTableColumn}
              autoId={autoId ? autoId + '-filter-' + field : undefined}
            />
          )}
        </div>
      ),
      render: (_, row) => cell(row, column),
    });
  }
  const commands = option.command?.commands ?? option.commands;
  if (commands?.length) {
    const actions: TableColumnType<TableRow<T>> = {
      key: 'commands',
      title: t('core.component.table.mobile.tools'),
      render: (_, { item }) => (
        <span className="sd-table__commands">
          {commands.map((command, i) => {
            const { hidden, disabled, title } = commandState(command, item);
            if (hidden) return null;
            return (
              <Button
                key={i}
                type="link"
                className="sd-table__link"
                disabled={disabled}
                onClick={() => command.click(item)}
              >
                {title}
              </Button>
            );
          })}
        </span>
      ),
    };
    if (option.command?.align === 'left') columns.unshift(actions);
    else columns.push(actions);
  }
  return columns;
}
