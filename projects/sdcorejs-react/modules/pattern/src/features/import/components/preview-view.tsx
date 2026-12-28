// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/import), MIT.
import { useMemo } from 'react';
import { SdTable, type SdTableOption } from '../../../../../../components/table/index.js';
import type { ImportPreviewRowDto } from '../services/import.model.js';

const RESULTS = [
  { id: 'new', name: 'Thêm mới', color: 'success' },
  { id: 'duplicate', name: 'Trùng mã', color: 'warning' },
  { id: 'invalid', name: 'Lỗi', color: 'error' },
] as const;

/** Each row with what the API found. */
export function PreviewView({ rows }: { rows: readonly ImportPreviewRowDto[] }) {
  const option = useMemo<SdTableOption<ImportPreviewRowDto>>(
    () => ({
      type: 'local',
      rowKey: 'index',
      items: () => [...rows],
      paginate: { pageSize: 50 },
      filter: { hideInlineFilter: 'auto' },
      mobile: {
        rowLabel: (row) => row.name || row.code,
        template: {
          data: ({ result }) => ({
            title: 'name',
            subtitle: 'code',
            badge: 'result',
            highlight: 'price',
            // The API explains only what it will not add.
            fields: result === 'new' ? [] : ['message'],
          }),
        },
      },
      columns: [
        { field: 'code', title: 'Mã', type: 'string', width: '110px' },
        { field: 'name', title: 'Tên sản phẩm', type: 'string', minWidth: '180px' },
        { field: 'price', title: 'Giá bán (₫)', type: 'number', width: '120px' },
        {
          field: 'result',
          title: 'Kết quả',
          type: 'values',
          width: '130px',
          option: { items: [...RESULTS], valueField: 'id', displayField: 'name' },
          useBadge: (result) => ({
            type: 'round',
            color: RESULTS.find(({ id }) => id === result)?.color,
          }),
        },
        { field: 'message', title: 'Ghi chú', type: 'string', minWidth: '160px' },
      ],
    }),
    [rows],
  );
  return <SdTable autoId="import-preview" option={option} />;
}
