import type { CSSProperties } from 'react';
import { Button, type TableColumnGroupType, type TableColumnType } from 'antd';
import { GlyphArrowDown, GlyphArrowUp, GlyphFunnel, GlyphFunnelFilled } from '../../icon/src/lucide.js';
import type { SdI18n } from '../../../core/index.js';
import { booleanText, fieldValue, sortRequest, type TableRow } from './table-data.js';
import type {
  SdTableColumn,
  SdTableColumnNormal,
  SdTableFilterRequest,
  SdTableOption,
} from './table.types.js';
import { CutText } from './table-cell.js';
import { HeaderOnly, ResizeHandle, widthVariable } from './table-heading.js';
import { columnLabel, leafColumns, type TableLayout } from './table-layout.js';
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
  column: SdTableColumnNormal<T>,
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
  return (row: TableRow<T>, column: SdTableColumnNormal<T>, truncate = false) => {
    const item = row.item;
    if (column.cell?.templateRef) return column.cell.templateRef({ item, column, autoId });
    const value = fieldValue(item, column.field);
    const text = display(row, column, value, number, context);
    const tooltip = column.tooltip?.(value, item);
    const content =
      truncate && text ? (
        <CutText type={column.cell?.truncate?.type} silent={!!tooltip}>
          {text}
        </CutText>
      ) : (
        text
      );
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
}
type Column<T> = TableColumnType<TableRow<T>>;

/** The data columns of the table, with their headers, filters and groups. */
export function dataColumns<T>(args: TableColumnsArgs<T>): (Column<T> | TableColumnGroupType<TableRow<T>>)[] {
  const { option, layout, request, update, i18n, autoId, total, filters, context, onResize } = args;
  const { t } = i18n;
  const cell = cellRenderer<T>(i18n, autoId, context);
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
  const leaf = (column: SdTableColumnNormal<T>): Column<T> => {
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
      render: (_, row) => cell(row, column, truncate),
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
