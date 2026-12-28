# States

Đang tải, rỗng, lỗi và thiếu quyền. Thanh công cụ của `/pattern` đổi độ trễ, lỗi giả lập (500, timeout, 404, 403) và vai trò để xem từng trạng thái trên mọi route; drawer "Tùy chỉnh hiển thị" của `/pattern/order` ép trạng thái đọc của danh sách.

## Khi nào dùng / khi nào không

- Mọi vùng tải dữ liệu đều có trạng thái đang tải, rỗng và lỗi riêng.
- Bảng `SdTable` đã tự có ba trạng thái này: không bọc thêm.

## Code mẫu

Tab Tài liệu tải ở lần mở đầu tiên và dùng trạng thái của `SdTable`.

<!-- @source features/customer/components/documents-view.tsx -->
```tsx
import { useMemo, useRef, useState } from 'react';
import { SdDataState } from '@sdcorejs/react/components/data-state';
import { SdTable, type SdTableOption, type SdTableRef } from '@sdcorejs/react/components/table';
import { useSdFormat } from '@sdcorejs/react/pipes';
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
```

Bản ghi của trang tải trước khi trang mở; `PatternRecord` chuyển 404, 403, lỗi mạng thành trang lỗi của ứng dụng:

<!-- @source features/customer/components/customer-record.tsx -->
```tsx
import type { ReactNode } from 'react';
import { useApiService } from '../../../core/pattern-runtime.js';
import { PatternRecord, RECORD_TIMEOUT, recordOf } from '../../../core/routing/pattern-record.js';
import type { CustomerDto } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';

export interface CustomerRecordProps {
  id: string;
  /** `onSaved` takes the record that a save returned, so the page shows it without another request. */
  children: (customer: CustomerDto, onSaved: (customer: CustomerDto) => void) => ReactNode;
}

/** Reads the customer of the address before its page opens. A failure (404, 403, no answer) takes the place of the page. */
export function CustomerRecord({ id, children }: CustomerRecordProps) {
  const customers = useApiService(CustomerService);
  return (
    <PatternRecord
      recordKey={id}
      load={(signal) => recordOf(id, customers.detail(id, { signal, timeout: RECORD_TIMEOUT }))}
    >
      {(customer, { set }) => children(customer, set)}
    </PatternRecord>
  );
}
```

Quyền vào từng route:

<!-- @source features/order/routes.tsx -->
```tsx
import { lazy } from 'react';
import type { PatternRoute } from '../../core/routing/pattern-route.js';
import { OrderRecord, UpdatableOrder } from './components/order-record.js';

const ListPage = lazy(() => import('./pages/list.page.js'));
const CreatePage = lazy(() => import('./pages/create.page.js'));
const DetailPage = lazy(() => import('./pages/detail.page.js'));
const UpdatePage = lazy(() => import('./pages/update.page.js'));

/**
 * The detail opens in a drawer over the list or as a page, as the list is set. Create and update are always pages in the
 * place of the list.
 */
export const routes: readonly PatternRoute[] = [
  {
    path: '',
    permission: 'PATTERN_ORDER_R_LIST',
    render: ({ child, open }) => (
      <ListPage child={child} detail={open && open !== ':id/detail' ? 'page' : undefined} />
    ),
    children: [
      {
        path: 'create',
        permission: 'PATTERN_ORDER_C_CREATE',
        render: () => <CreatePage />,
      },
      {
        path: ':id/detail',
        permission: 'PATTERN_ORDER_R_DETAIL',
        render: ({ params: { id = '' } }) => <DetailPage key={id} id={id} />,
      },
      {
        path: ':id/update',
        permission: 'PATTERN_ORDER_U_UPDATE',
        render: ({ params: { id = '' } }) => (
          <OrderRecord id={id}>
            {(order) => (
              <UpdatableOrder order={order}>
                <UpdatePage key={id} order={order} />
              </UpdatableOrder>
            )}
          </OrderRecord>
        ),
      },
    ],
  },
];
```

## Quy tắc

- MUST tải bản ghi bắt buộc trước khi dựng trang; không mở trang rồi mới báo lỗi. Ứng dụng quyết định trang lỗi bằng `renderFailure` của `SdPatternRoutes`.
- MUST có lối quay lại trên trang không tìm thấy, không có quyền và lỗi: nút về danh sách, hoặc về trang đầu khi người dùng cũng không được xem danh sách.
- MUST khai báo `permission` cho mọi route có dữ liệu.
- MUST giữ các vùng phụ (tab của hồ sơ, relation) có trạng thái riêng; lỗi một vùng không làm hỏng cả trang.
- MUST không biến lỗi thành dữ liệu rỗng thành công; có nút thử lại khi lỗi có thể hết.
- MUST giữ dữ liệu người dùng đã nhập khi lưu lỗi (500, timeout).
- SHOULD dùng `SdDataState` cho vùng không phải bảng; `retryable` khi thử lại có ý nghĩa.

## Lỗi hay gặp

- Bắt lỗi API rồi trả mảng rỗng: người dùng thấy "Không có dữ liệu" khi máy chủ đang lỗi.
- Chỉ ẩn nút theo quyền mà không chặn route: mở URL trực tiếp vẫn vào được.
- Bỏ qua câu trả lời đến muộn: đổi bản ghi khi request cũ còn chạy thì dữ liệu cũ đè dữ liệu mới. `useResource` hủy request của khóa cũ.
