import { useImperativeHandle } from 'react';
import { Table } from 'antd';
import { useSdI18n } from '../../../core/index.js';
import { SdButton } from '../../button/index.js';
import type { SdTableProps } from './table.types.js';
import { fieldValue, initialRequest, isFiltered, type TableRow } from './table-data.js';
import { cellRenderer, tableColumns } from './table-adapter.js';
import { TableCards, TableSort, usePhone } from './table-cards.js';
import { TablePager } from './table-pager.js';
import { TableQueryBar } from './table-query-bar.js';
import { useTableData } from './use-table-data.js';
import { useTableSelection } from './use-table-selection.js';

/** Displays a local collection or a single remotely processed page of rows. */
export function SdTable<T extends object>(props: SdTableProps<T>) {
  const { option, ref, hideReadError } = props;
  const autoId = props.autoId ? 'components-table-' + props.autoId : '';
  const i18n = useSdI18n();
  const { t } = i18n;
  const { page, request, update, readState, copy, reload, retryRead } = useTableData(props);
  const offset = request.pageNumber * request.pageSize;
  const cards = usePhone() && !!option.mobile?.template;
  function rowLabel(row: TableRow<T>, index: number) {
    const label = option.mobile?.rowLabel?.(row.item);
    if (label) return label;
    const key = cards && option.rowKey ? fieldValue(row.item, option.rowKey) : undefined;
    return typeof key === 'string' && key
      ? key
      : t('core.component.table.mobile.row', { index: offset + index + 1 });
  }
  const selection = useTableSelection(option, page, rowLabel);
  const { selectedItems } = selection;
  const columns = tableColumns(option, request, update, i18n, autoId, page?.total);
  if (selection.column) columns.unshift(selection.column);
  function clearFilter() {
    const { rawColumnFilter, columnOperator, quickSearch } = initialRequest(option);
    update({ ...request, pageNumber: 0, rawColumnFilter, columnOperator, quickSearch });
  }
  useImperativeHandle(ref, () => ({
    dataItems: page?.rows.map((row) => row.item) ?? [],
    selectedItems,
    readState,
    getFilterRequest: copy,
    retryRead,
    reload: () => reload(),
    reloadFirstPage: () => reload(true),
    clearFilter,
  }));
  const busy = readState.status === 'loading';
  const failed = readState.status === 'error';
  const filtered =
    Object.values(request.rawColumnFilter).some(isFiltered) || !!request.quickSearch?.term.trim();
  const message = busy ? (
    <span role="status">{t('core.component.data-state.loading.title')}</span>
  ) : failed ? (
    hideReadError ? null : (
      <div role="alert" className="sd-table__message">
        {t('core.component.table.error-occurred')}
        <SdButton size="sm" type="outline" title={t('core.common.retry')} onClick={retryRead} />
      </div>
    )
  ) : (
    <span role="status">
      {t(filtered ? 'core.component.table.no-results' : 'core.component.table.no-data')}
    </span>
  );
  const rows = page?.rows ?? [];
  // Phone cards have no header, so their filters always live in the bar.
  const conditions = !option.filter?.disabled && (option.filter?.mode === 'query-bar' || cards);
  const { selector } = option;
  const actions = selector?.actions?.filter((action) => !action.hidden) ?? [];
  const bulk = selectedItems.length > 0 && (actions.length > 0 || !!selector?.message);
  const count = t('core.component.table.mobile.selected', { count: selectedItems.length });
  const summary =
    typeof selector?.message === 'function' ? selector.message(selectedItems) : selector?.message || count;
  return (
    <div className="sd-table" data-autoid={autoId || undefined} aria-busy={busy} data-cards={cards}>
      {(conditions || (option.filter?.quickSearch && !option.filter.disabled)) && (
        <TableQueryBar
          option={option}
          request={request}
          update={update}
          clear={clearFilter}
          autoId={autoId}
          conditions={conditions}
        />
      )}
      {cards && (
        <div className="sd-table__sortbar">
          {selection.all}
          <TableSort option={option} request={request} update={update} />
        </div>
      )}
      {bulk && (
        <div className="sd-table__bulk" role="group" aria-label={count}>
          <strong role="status">{summary}</strong>
          {actions.map((action, index) => (
            <SdButton
              key={index}
              size="sm"
              type={action.type ?? 'text'}
              color={action.color ?? 'primary'}
              title={action.title}
              tooltip={action.tooltip}
              prefixIcon={action.icon}
              onClick={() => action.click(selectedItems)}
            />
          ))}
          <span className="sd-table__bulk-clear">
            <SdButton
              size="sm"
              type="text"
              title={t('core.component.table.mobile.clear-field')}
              onClick={selection.clear}
            />
          </span>
        </div>
      )}
      {cards ? (
        rows.length ? (
          <TableCards
            option={option}
            rows={rows}
            cell={cellRenderer<T>(i18n, autoId)}
            choice={selection.choice}
            selected={selection.has}
            label={rowLabel}
          />
        ) : (
          <div className="sd-table__empty">{message}</div>
        )
      ) : (
        <div className="sd-table__scroll">
          <Table
            columns={columns}
            dataSource={rows}
            pagination={false}
            rowKey="key"
            size="small"
            rowClassName={(row) => (selection.has(row) ? 'sd-table__row--selected' : '')}
            locale={{ emptyText: <div className="sd-table__empty">{message}</div> }}
          />
        </div>
      )}
      <TablePager option={option.paginate} page={page} request={request} update={update} />
    </div>
  );
}
