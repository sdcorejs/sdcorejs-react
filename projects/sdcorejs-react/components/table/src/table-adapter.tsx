import { Button, type TableColumnType } from 'antd';
import { ArrowDownOutlined, ArrowUpOutlined } from '@ant-design/icons';
import { SdSearchField } from '../../../forms/search-field/index.js';
import type { SdI18n } from '../../../core/index.js';
import { booleanText, columnLabel, fieldValue, sortRequest, type TableRow } from './table-data.js';
import type { SdTableColumn, SdTableCommand, SdTableFilterRequest, SdTableOption } from './table.types.js';

function display<T>(row: TableRow<T>, column: SdTableColumn<T>, value: unknown, number: Intl.NumberFormat) {
  if (row.display.has(column.field)) return row.display.get(column.field);
  if (value == null || value === '') return '';
  if (column.type === 'boolean') return booleanText(column, value === true);
  if (column.type === 'number' && typeof value === 'number') return number.format(value);
  return String(value);
}

/** One renderer for the cells of the table and the slots of a phone card. */
export function cellRenderer<T>({ locale }: SdI18n, autoId: string) {
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 20 });
  return (row: TableRow<T>, column: SdTableColumn<T>) => {
    const item = row.item;
    if (column.cell?.templateRef) return column.cell.templateRef({ item, column, autoId });
    const value = fieldValue(item, column.field);
    const content = display(row, column, value, number);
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

export function tableColumns<T>(
  option: SdTableOption<T>,
  request: SdTableFilterRequest<T>,
  update: (next: SdTableFilterRequest<T>) => void,
  i18n: SdI18n,
  autoId: string,
  total?: number,
) {
  const { t } = i18n;
  const cell = cellRenderer<T>(i18n, autoId);
  const columns: TableColumnType<TableRow<T>>[] = [];
  const showFilter =
    !option.filter?.disabled &&
    option.filter?.mode !== 'query-bar' &&
    option.filter?.hideInlineFilter !== true &&
    !(
      option.filter?.hideInlineFilter === 'auto' &&
      total !== undefined &&
      total <= 10 &&
      Object.keys(request.rawColumnFilter).length === 0
    );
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
    const filterValue = String(request.rawColumnFilter[field] ?? '');
    function filter(value: string | boolean) {
      const rawColumnFilter = { ...request.rawColumnFilter, [field]: value };
      if (value === '') delete rawColumnFilter[field];
      column.filter?.onChange?.(value, column, { ...rawColumnFilter });
      update({ ...request, rawColumnFilter, pageNumber: 0 });
    }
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
                <ArrowDownOutlined aria-hidden="true" />
              ) : (
                <ArrowUpOutlined aria-hidden="true" />
              )}
            </button>
          ) : (
            header
          )}
          {showFilter &&
            !column.filter?.disabled &&
            (column.type === 'boolean' ? (
              <select
                className="sd-table__select"
                aria-label={filterLabel}
                value={filterValue}
                onChange={(e) => filter(e.target.value === '' ? '' : e.target.value === 'true')}
              >
                <option value="">—</option>
                <option value="true">{booleanText(column, true)}</option>
                <option value="false">{booleanText(column, false)}</option>
              </select>
            ) : (
              <SdSearchField
                ariaLabel={filterLabel}
                model={filterValue}
                size="sm"
                clearable
                autoId={autoId ? autoId + '-filter-' + field : undefined}
                onModelChange={filter}
                onCleared={() => filter('')}
              />
            ))}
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
