import type { CSSProperties, ReactNode } from 'react';
import { Button } from 'antd';
import { GlyphArrowDown, GlyphArrowUp, GlyphFunnel, GlyphFunnelFilled } from '../../icon/src/lucide.js';
import type { SdNumberFormat } from '../../../configurations/index.js';
import type { SdI18n } from '../../../core/index.js';
import { booleanText, fieldValue, sortRequest, type TableRow } from './table-data.js';
import type {
  SdTableColumn,
  SdTableColumnNormal,
  SdTableFilterRequest,
  SdTableOption,
} from './table.types.js';
import { SdBadge } from '../../badge/index.js';
import { CutText } from './table-cell.js';
import { attempt, cellBadge, CopyCell, isTrue, SafeHtml } from './table-cell-content.js';
import { HeaderOnly, ResizeHandle, widthVariable } from './table-heading.js';
import type { AggregateFormat, RowColumn, RowColumnGroup } from './table-line-cells.js';
import type { RowLine } from './table-lines.js';
import { columnLabel, leafColumns, type TableLayout } from './table-layout.js';
import { ColumnFilterControl } from './filter/filter-controls.js';
import { hasActiveColumnFilter } from './filter/filter-request.js';
import type { TableFilterSession } from './filter/use-table-filter.js';

/** Labels of `values` / `lazy-values` cells, by column field and value. */
export type CellLabels = ReadonlyMap<string, ReadonlyMap<unknown, string>>;
export interface CellContext {
  toFormat: (value: unknown, format: string) => string;
  /** `format.number` of the configuration */
  numbers?: SdNumberFormat;
  labels?: CellLabels;
  /** The items a `values` column loaded, by field. */
  lists?: ReadonlyMap<string, readonly Record<string, unknown>[]>;
}

const formats = { date: 'dd/MM/yyyy', time: 'HH:mm:ss', datetime: 'dd/MM/yyyy HH:mm:ss' };
/** Numbers follow `format.number` of the configuration, as in `SdInputNumber`, and not the language. */
export const cellNumber = (format?: SdNumberFormat, maximumFractionDigits = 20) =>
  new Intl.NumberFormat(format === '1.234.567,89' ? 'vi' : 'en', { maximumFractionDigits });
/** Results look like the cells above them. A calculated number has at most two decimals. */
export function aggregateFormat<T>(context: CellContext): AggregateFormat<T> {
  const number = cellNumber(context.numbers, 2);
  const count = cellNumber(context.numbers, 0);
  return (value, column, counts) => {
    if (value === null || value === undefined) return '--';
    if (typeof value === 'number') return (counts ? count : number).format(value);
    if (value instanceof Date)
      return context.toFormat(value, column.type === 'datetime' ? formats.datetime : formats.date) || '--';
    return String(value);
  };
}

/** The text of a cell, without its template. */
export function cellText<T>(
  row: TableRow<T>,
  column: SdTableColumnNormal<T>,
  value: unknown,
  number: Intl.NumberFormat,
  context?: CellContext,
) {
  if (row.display.has(column.field)) return row.display.get(column.field);
  if (value == null || value === '') return '';
  if (column.type === 'boolean') return booleanText(column, isTrue(value));
  if (column.type === 'number' && typeof value === 'number') return number.format(value);
  if (context && (column.type === 'date' || column.type === 'datetime' || column.type === 'time')) {
    return context.toFormat(value, formats[column.type]) || String(value);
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
export function cellRenderer<T>(autoId: string, context?: CellContext) {
  const number = cellNumber(context?.numbers);
  function content(row: TableRow<T>, column: SdTableColumnNormal<T>, value: unknown, truncate: boolean) {
    const item = row.item;
    if (column.cell?.templateRef) return column.cell.templateRef({ item, column, autoId });
    const { htmlTemplate } = column;
    const click = column.click && (() => column.click?.(value, item));
    const tooltip = attempt(column, () => column.tooltip?.(value, item)) || undefined;
    const html = htmlTemplate && attempt(column, () => htmlTemplate(value, item));
    if (html !== undefined) {
      const safe = <SafeHtml html={html} onClick={click} title={tooltip} />;
      return truncate && html ? (
        <CutText type={column.cell?.truncate?.type} silent={!!tooltip}>
          {safe}
        </CutText>
      ) : (
        safe
      );
    }
    const own = row.display.has(column.field);
    const text = cellText(row, column, value, number, context);
    if (!column.transform) {
      const items =
        column.type !== 'values'
          ? []
          : Array.isArray(column.option.items)
            ? column.option.items
            : (context?.lists?.get(column.field) ?? []);
      const badge = cellBadge(column, value, item, text, items);
      if (badge) return <SdBadge {...badge} tooltip={tooltip ?? badge.tooltip} onClick={click} />;
    }
    const shown =
      truncate && text ? (
        <CutText type={column.cell?.truncate?.type} silent={!!tooltip}>
          {text}
        </CutText>
      ) : (
        // What `transform` returns stays as it is, also nothing.
        text || (own ? text : '--')
      );
    return click ? (
      <Button type="link" className="sd-table__link" title={tooltip} onClick={click}>
        {shown}
      </Button>
    ) : (
      <span title={tooltip}>{shown}</span>
    );
  }
  return (row: TableRow<T>, column: SdTableColumnNormal<T>, truncate = false) => {
    const value = fieldValue(row.item, column.field);
    const cell = content(row, column, value, truncate);
    if (!column.cell?.copiable) return cell;
    const end = (column.align ?? (column.type === 'number' ? 'right' : 'left')) === 'right';
    return (
      <CopyCell value={value} end={end}>
        {cell}
      </CopyCell>
    );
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

export interface TableColumnsArgs<T> {
  option: SdTableOption<T>;
  layout: TableLayout<T>;
  request: SdTableFilterRequest<T>;
  update: (next: SdTableFilterRequest<T>) => void;
  i18n: SdI18n;
  autoId: string;
  total?: number;
  filters: HeaderFilters;
  context: CellContext;
  /** Stores the width a user dragged. Without it the columns have no handle. */
  onResize?: (field: string, width: string) => void;
  /** Goes around the content of the first column. */
  lead?: (line: RowLine<T>, content: ReactNode) => ReactNode;
}

/** The data columns of the table, with their headers, filters and groups. */
export function dataColumns<T>(args: TableColumnsArgs<T>): (RowColumn<T> | RowColumnGroup<T>)[] {
  const { option, layout, request, update, i18n, autoId, total, filters, context, onResize, lead } = args;
  const { t } = i18n;
  const cell = cellRenderer<T>(autoId, context);
  const { session } = filters;
  const leaves = leafColumns(option.columns);
  const showFilter =
    filters.view === 'search-bar' &&
    !option.filter?.disabled &&
    option.filter?.hideInlineFilter !== true &&
    !(
      option.filter?.hideInlineFilter === 'auto' &&
      total !== undefined &&
      total <= 10 &&
      !hasActiveColumnFilter(
        session.draft.columnFilter,
        leaves as unknown as SdTableColumnNormal[],
        session.draft.columnOperator,
      )
    );
  const showIcon = filters.view === 'query-bar' && !option.filter?.disabled;
  const sized = !!option.config?.visible || !!option.config?.resizable;
  const header = (column: SdTableColumn<T>) =>
    typeof column.title === 'object' && column.title.templateRef
      ? column.title.templateRef({ column })
      : columnLabel(column);
  const leaf = (column: SdTableColumnNormal<T>): RowColumn<T> => {
    const { field } = column;
    const label = columnLabel(column);
    const align = column.align ?? (column.type === 'number' ? 'right' : 'left');
    const sortable = option.sort?.enable && column.sortable;
    const direction = request.orderBy === field ? request.orderDirection : undefined;
    const ariaSort = direction === 'ASC' ? 'ascending' : direction === 'DESC' ? 'descending' : 'none';
    const filterLabel = t('core.component.table.filter-by', { title: label });
    const chipKey = showIcon ? filters.columnKeys?.get(field) : undefined;
    const filtering = !!chipKey && !!filters.activeKeys?.has(chipKey);
    const truncate = !!column.cell?.truncate?.enable;
    const variable = widthVariable(leaves.findIndex((item) => item.field === field));
    // A width the user sets is exact: the content of the column gives way, and a crowded table scrolls.
    const exact = sized || (truncate && !!column.width);
    const limits: CSSProperties = exact
      ? {
          boxSizing: 'border-box',
          minWidth: `var(${variable}${column.minWidth ? ', ' + column.minWidth : ''})`,
          maxWidth: `var(${variable}${truncate ? ', 240px' : column.maxWidth ? ', ' + column.maxWidth : ''})`,
        }
      : { minWidth: column.minWidth, maxWidth: column.maxWidth ?? (truncate ? '240px' : undefined) };
    return {
      key: 'field:' + field,
      width: sized ? `var(${variable})` : column.width,
      align,
      fixed: column.fixed ? 'start' : undefined,
      onHeaderCell: () => ({ 'aria-sort': sortable ? ariaSort : undefined, style: limits }),
      onCell: () => ({
        style: exact && column.width && !truncate ? { ...limits, overflowWrap: 'anywhere' } : limits,
      }),
      title: (
        <HeaderOnly>
          <div className="sd-table__heading" data-align={align} data-sized={exact || undefined}>
            {sortable ? (
              <button
                type="button"
                className="sd-table__sort"
                data-direction={direction}
                onClick={() => update(sortRequest(request, field))}
              >
                <span className="sd-table__label">{header(column)}</span>
                {direction === 'DESC' ? (
                  <GlyphArrowDown aria-hidden="true" />
                ) : (
                  <GlyphArrowUp aria-hidden="true" />
                )}
              </button>
            ) : (
              <span className="sd-table__label">{header(column)}</span>
            )}
            {chipKey && (
              <button
                type="button"
                className="sd-table__filter-trigger"
                aria-label={filterLabel}
                aria-haspopup="dialog"
                data-active={filtering || undefined}
                data-autoid={autoId ? autoId + '-filter-trigger-' + field : undefined}
                onClick={() => filters.openField?.(chipKey)}
              >
                {filtering ? <GlyphFunnelFilled aria-hidden="true" /> : <GlyphFunnel aria-hidden="true" />}
              </button>
            )}
            {showFilter && !column.filter?.disabled && (
              <ColumnFilterControl
                session={session}
                column={column as unknown as SdTableColumnNormal}
                autoId={autoId ? autoId + '-inline-' + field : undefined}
              />
            )}
          </div>
          {onResize && (
            <ResizeHandle
              variable={variable}
              min={column.minWidth}
              max={column.maxWidth}
              onResize={(next) => onResize(field, next)}
            />
          )}
        </HeaderOnly>
      ),
      render: (_, line) => {
        const content = cell(line.row, column, truncate);
        return lead && field === layout.shown[0]?.field ? lead(line, content) : content;
      },
    };
  };
  return layout.headers.map((column) =>
    column.type === 'children'
      ? {
          key: 'group:' + column.field,
          align: 'center',
          title: (
            <HeaderOnly>
              <span className="sd-table__group">{header(column)}</span>
            </HeaderOnly>
          ),
          fixed: column.fixed ? 'start' : undefined,
          children: column.children.map(leaf),
        }
      : leaf(column),
  );
}
