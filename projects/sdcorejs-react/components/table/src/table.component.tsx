import { useCallback, useImperativeHandle, useMemo, useState } from 'react';
import { Table } from 'antd';
import { useSdI18n } from '../../../core/index.js';
import { useSdDateTime } from '../../../services/date-time/index.js';
import { SdButton } from '../../button/index.js';
import type { SdTableProps } from './table.types.js';
import { fieldValue, type TableRow } from './table-data.js';
import { cellRenderer, tableColumns, type CellContext } from './table-adapter.js';
import { TableCards, TableSort, usePhone } from './table-cards.js';
import { TablePager } from './table-pager.js';
import { TableQueryBar, useTableQueryContext } from './table-query-bar.js';
import { useTableData } from './use-table-data.js';
import { useTableSelection } from './use-table-selection.js';
import { useCellLabels } from './use-cell-labels.js';
import { TableSearchBar } from './filter/filter-controls.js';
import { isTableFilterFieldActive, type TableFilterView } from './filter/filter-fields.js';
import { tableActiveQueryKeys } from './filter/filter-query.js';
import { isEmptyFilterValue } from './filter/filter-value.js';
import { filterStateOf, useTableFilter } from './filter/use-table-filter.js';

/** Displays a local collection or a single remotely processed page of rows. */
export function SdTable<T extends object>(props: SdTableProps<T>) {
  const { option, ref, hideReadError } = props;
  const autoId = props.autoId ? 'components-table-' + props.autoId : '';
  const i18n = useSdI18n();
  const { t } = i18n;
  const dateTime = useSdDateTime();
  const data = useTableData(props);
  const { page, request, read, update, readState, copy, retryRead } = data;
  const offset = request.pageNumber * request.pageSize;
  const cards = usePhone() && !!option.mobile?.template;
  // Columns filter without a `filter` option; only `filter.disabled` turns filtering off.
  const filterOn = !option.filter?.disabled;
  // Phone cards have no header, so their filters live in the query bar and every edit applies.
  const view: TableFilterView = cards
    ? 'mobile'
    : option.filter?.mode === 'query-bar'
      ? 'query-bar'
      : 'search-bar';
  const session = useTableFilter({
    option,
    view,
    applied: useMemo(() => filterStateOf(request), [request]),
    write: data.writeFilter,
    reads: data.reads,
  });
  const queryContext = useTableQueryContext(option, session);
  const queryBar =
    filterOn && view !== 'search-bar' && (queryContext.fields.length > 0 || queryContext.search);
  // A header icon asks the query bar to open the chip of its column.
  const [openRequest, setOpenRequest] = useState<{ key: string; count: number }>();
  const openField = useCallback(
    (key: string) => setOpenRequest((current) => ({ key, count: (current?.count ?? 0) + 1 })),
    [],
  );
  const hintId = autoId ? autoId + '-required' : undefined;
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
  const pageRows = page?.rows;
  const rows = useMemo(() => pageRows ?? [], [pageRows]);
  const items = useMemo(() => rows.map((row) => row.item), [rows]);
  const labels = useCellLabels(option.columns, items);
  const cellContext: CellContext = {
    toFormat: (value, format) => dateTime.toFormat(value as Date, format),
    labels,
  };
  const activeKeys = queryBar ? tableActiveQueryKeys(session.draft, queryContext) : undefined;
  const columns = tableColumns(
    option,
    request,
    update,
    i18n,
    autoId,
    page?.total,
    {
      session,
      view,
      columnKeys: queryBar ? queryContext.columnKeys : undefined,
      activeKeys,
      openField,
    },
    cellContext,
  );
  if (selection.column) columns.unshift(selection.column);
  useImperativeHandle(ref, () => ({
    dataItems: items,
    selectedItems,
    readState,
    getFilterRequest: copy,
    retryRead,
    reload: () => {
      session.flush(false);
      data.reload();
    },
    reloadFirstPage: () => {
      session.flush(false);
      data.reload(true);
    },
    clearFilter: session.reset,
    setFilter: session.set,
  }));
  const busy = readState.status === 'loading';
  const failed = readState.status === 'error';
  const readFilter = filterStateOf(read);
  const filtered =
    read.pageNumber !== 0 ||
    !!readFilter.search.term.trim() ||
    Object.values(readFilter.columnFilter).some((value) => !isEmptyFilterValue(value)) ||
    session.fields.some((field) => isTableFilterFieldActive(field, readFilter));
  const required = (session.search?.filters ?? [])
    .filter((item) => item.required && isEmptyFilterValue(readFilter.search.filters[item.field]))
    .map((item) => item.title);
  const requiredHint = required.length
    ? t('core.component.query-bar.required', { label: required.join(', ') })
    : '';
  const message = busy ? (
    <span role="status">{t('core.component.data-state.loading.title')}</span>
  ) : failed ? (
    hideReadError ? null : (
      <div role="alert" className="sd-table__message">
        {t('core.component.table.error-occurred')}
        <SdButton size="sm" type="outline" title={t('core.common.retry')} onClick={retryRead} />
      </div>
    )
  ) : requiredHint ? (
    <span role="status" id={hintId} className="sd-table__required-hint">
      {requiredHint}
    </span>
  ) : (
    <span role="status">
      {t(filtered ? 'core.component.table.no-results' : 'core.component.table.no-data')}
    </span>
  );
  const { selector } = option;
  const actions = selector?.actions?.filter((action) => !action.hidden) ?? [];
  const bulk = selectedItems.length > 0 && (actions.length > 0 || !!selector?.message);
  const count = t('core.component.table.mobile.selected', { count: selectedItems.length });
  const summary =
    typeof selector?.message === 'function' ? selector.message(selectedItems) : selector?.message || count;
  return (
    <div className="sd-table" data-autoid={autoId || undefined} aria-busy={busy} data-cards={cards}>
      {filterOn && view === 'search-bar' && session.row && (
        <TableSearchBar session={session} autoId={autoId} />
      )}
      {queryBar && (
        <TableQueryBar
          option={option}
          session={session}
          context={queryContext}
          autoId={autoId}
          mobile={view === 'mobile'}
          hintId={requiredHint ? hintId : undefined}
          openRequest={openRequest}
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
            cell={cellRenderer<T>(i18n, autoId, cellContext)}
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
