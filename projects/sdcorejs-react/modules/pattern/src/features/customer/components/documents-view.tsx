// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/customer), MIT.
import { useMemo, useRef, useState } from 'react';
import { SdDataState } from '../../../../../../components/data-state/index.js';
import { SdTable, type SdTableOption, type SdTableRef } from '../../../../../../components/table/index.js';
import { useSdFormat } from '../../../../../../pipes/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import type { CustomerDocumentDto, CustomerRelationProps } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';
import { DocumentPreview } from './document-preview.js';

/** The files of a customer. The name opens a preview. */
export function DocumentsView({ customerId }: CustomerRelationProps) {
  const customers = useApiService(CustomerService);
  const { number } = useSdFormat();
  const table = useRef<SdTableRef<CustomerDocumentDto>>(null);
  const [shown, setShown] = useState<CustomerDocumentDto | null>(null);
  const [filtered, setFiltered] = useState(false);
  const option = useMemo<SdTableOption<CustomerDocumentDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items(_, req) {
        setFiltered(!!req.filters?.length);
        return customers.documents(customerId, req);
      },
      paginate: { pageSize: 10 },
      filter: { hideInlineFilter: 'auto' },
      columns: [
        {
          field: 'name',
          title: 'Tên tài liệu',
          type: 'string',
          cell: {
            templateRef: ({ item }) => (
              <button type="button" className="sd-pattern-link" onClick={() => setShown(item)}>
                {item.name}
              </button>
            ),
          },
        },
        { field: 'uploadedAt', title: 'Ngày tải lên', type: 'date', width: '160px' },
        {
          field: 'size',
          title: 'Dung lượng',
          type: 'number',
          width: '130px',
          filter: { disabled: true },
          cell: { templateRef: ({ item }) => number(item.size / 1024, 0) + ' KB' },
        },
      ],
    }),
    [customers, customerId, number],
  );
  return (
    <>
      <SdTable
        ref={table}
        autoId="customer-documents"
        syncQueryParams
        option={option}
        renderState={({ state, retry }) => (
          <SdDataState
            state={state}
            compact
            retryable={state === 'error'}
            title={state === 'error' ? 'Không tải được tài liệu' : undefined}
            message={
              state === 'error'
                ? undefined
                : filtered
                  ? 'Không có tài liệu phù hợp với bộ lọc.'
                  : 'Khách hàng chưa có tài liệu.'
            }
            onRetry={retry}
          />
        )}
      />
      {shown && <DocumentPreview document={shown} onClosed={() => setShown(null)} />}
    </>
  );
}
