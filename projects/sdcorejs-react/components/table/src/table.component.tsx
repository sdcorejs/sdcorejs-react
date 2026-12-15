import { useImperativeHandle } from 'react';
import { Button, Table } from 'antd';
import { useSdI18n } from '../../../core/index.js';
import type { SdTableProps } from './table.types.js';
import { initialRequest } from './table-data.js';
import { tableColumns } from './table-adapter.js';
import { TablePager } from './table-pager.js';
import { useTableData } from './use-table-data.js';
import { useTableSelection } from './use-table-selection.js';

/** Displays a local collection or a single remotely processed page of rows. */
export function SdTable<T extends object>(props: SdTableProps<T>) {
  const { option, ref, hideReadError } = props;
  const autoId = props.autoId ? 'components-table-' + props.autoId : '';
  const i18n = useSdI18n();
  const { t } = i18n;
  const { page, request, update, readState, copy, reload, retryRead } = useTableData(props);
  const selection = useTableSelection(option, page, request.pageNumber * request.pageSize);
  const columns = tableColumns(option, request, update, i18n, autoId, page?.total);
  if (selection.column) columns.unshift(selection.column);
  useImperativeHandle(ref, () => ({
    dataItems: page?.rows.map((row) => row.item) ?? [],
    selectedItems: selection.selectedItems,
    readState,
    getFilterRequest: copy,
    retryRead,
    reload: () => reload(),
    reloadFirstPage: () => reload(true),
    clearFilter: () =>
      update({ ...request, pageNumber: 0, rawColumnFilter: initialRequest(option).rawColumnFilter }),
  }));
  const busy = readState.status === 'loading';
  const failed = readState.status === 'error';
  const filtered = Object.keys(request.rawColumnFilter).length > 0;
  return (
    <div className="sd-table" data-autoid={autoId || undefined} aria-busy={busy}>
      <Table
        columns={columns}
        dataSource={page?.rows ?? []}
        pagination={false}
        rowKey="key"
        size="small"
        locale={{
          emptyText: busy ? (
            <span role="status">{t('core.component.data-state.loading.title')}</span>
          ) : failed ? (
            hideReadError ? null : (
              <div role="alert">
                {t('core.component.table.error-occurred')}{' '}
                <Button onClick={retryRead}>{t('core.common.retry')}</Button>
              </div>
            )
          ) : (
            <span role="status">
              {t(filtered ? 'core.component.table.no-results' : 'core.component.table.no-data')}
            </span>
          ),
        }}
      />
      <TablePager option={option.paginate} page={page} request={request} update={update} />
    </div>
  );
}
