import { Button, type TableColumnType } from 'antd';
import { SdSearchField } from '../../../forms/search-field/index.js';
import type { SdI18n } from '../../../core/index.js';
import { fieldValue, sortRequest, type TableRow } from './table-data.js';
import type { SdTableColumn, SdTableFilterRequest, SdTableOption } from './table.types.js';

function display<T>(row: TableRow<T>, column: SdTableColumn<T>, value: unknown, number: Intl.NumberFormat) {
  if (row.display.has(column.field)) return row.display.get(column.field);
  if (value == null || value === '') return '';
  if (column.type === 'boolean')
    return value === true ? column.option?.displayOnTrue || 'True' : column.option?.displayOnFalse || 'False';
  if (column.type === 'number' && typeof value === 'number') return number.format(value);
  return String(value);
}

export function tableColumns<T>(
  option: SdTableOption<T>,
  request: SdTableFilterRequest<T>,
  update: (next: SdTableFilterRequest<T>) => void,
  { t, locale }: SdI18n,
  autoId: string,
  total?: number,
) {
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 20 });
  const columns: TableColumnType<TableRow<T>>[] = [];
  const showFilter =
    !option.filter?.disabled &&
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
    const label = typeof title === 'string' ? title : title.title;
    const header = typeof title === 'object' && title.templateRef ? title.templateRef({ column }) : label;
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
      align: column.align,
      fixed: column.fixed ? 'start' : undefined,
      onHeaderCell: () => ({ 'aria-sort': sortable ? ariaSort : undefined }),
      title: (
        <div className="sd-table__heading">
          {sortable ? (
            <Button type="text" onClick={() => update(sortRequest(request, field))}>
              {header}
              <span aria-hidden="true">{direction === 'ASC' ? '↑' : direction === 'DESC' ? '↓' : '↕'}</span>
            </Button>
          ) : (
            header
          )}
          {showFilter &&
            !column.filter?.disabled &&
            (column.type === 'boolean' ? (
              <select
                aria-label={filterLabel}
                value={filterValue}
                onChange={(e) => filter(e.target.value === '' ? '' : e.target.value === 'true')}
              >
                <option value="">—</option>
                <option value="true">{column.option?.displayOnTrue || 'True'}</option>
                <option value="false">{column.option?.displayOnFalse || 'False'}</option>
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
      render: (_, row) => {
        const item = row.item;
        if (column.cell?.templateRef) return column.cell.templateRef({ item, column, autoId });
        const value = fieldValue(item, field);
        const content = display(row, column, value, number);
        const tooltip = column.tooltip?.(value, item);
        return column.click ? (
          <Button type="link" title={tooltip} onClick={() => column.click?.(value, item)}>
            {content}
          </Button>
        ) : (
          <span title={tooltip}>{content}</span>
        );
      },
    });
  }
  const commands = option.command?.commands ?? option.commands;
  if (commands?.length) {
    const actions: TableColumnType<TableRow<T>> = {
      key: 'commands',
      title: t('core.component.table.mobile.tools'),
      render: (_, { item }) =>
        commands.map((command, i) => {
          const { hidden, disabled, title } = command;
          if (typeof hidden === 'function' ? hidden(item) : hidden) return null;
          return (
            <Button
              key={i}
              type="link"
              disabled={typeof disabled === 'function' ? disabled(item) : disabled}
              onClick={() => command.click(item)}
            >
              {typeof title === 'function' ? title(item) : title}
            </Button>
          );
        }),
    };
    if (option.command?.align === 'left') columns.unshift(actions);
    else columns.push(actions);
  }
  return columns;
}
