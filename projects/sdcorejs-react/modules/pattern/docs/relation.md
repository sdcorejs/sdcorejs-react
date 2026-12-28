# Relation

Hiện bản ghi liên quan theo ID bằng `cachedDetail(id)` của service sở hữu entity và hook `useResource`. Mẫu: điện thoại khách trên chi tiết đơn hàng, tên sản phẩm trên dòng hàng.

## Khi nào dùng / khi nào không

- Dùng khi bản ghi chỉ có ID của entity khác và màn cần tên, mã hay field khác của entity đó.
- Response đã có tên (chứng từ giữ snapshot tên khách lúc lập đơn): hiện snapshot, không tra lại tên hiện tại.

## Code mẫu

Một component nhỏ hiện tên theo ID, dùng được trong ô của bảng:

<!-- @source features/order/components/lines-view.tsx -->
```tsx
import { useMemo } from 'react';
import { SdSection } from '@sdcorejs/react/components/section';
import { SdTable, type SdTableOption } from '@sdcorejs/react/components/table';
import { useApiService } from '../../../core/pattern-runtime.js';
import { useResource } from '../../../utils/use-resource.js';
import { ProductService } from '../../product/services/product.service.js';
import type { OrderLineDto } from '../services/order.model.js';

/** The name of a product by ID. The ID itself never shows, and a failure does not look like an empty name. */
function ProductName({ id }: { id: string }) {
  const products = useApiService(ProductService);
  const { state, value } = useResource(id, () => products.cachedDetail(id));
  return <span>{value?.name ?? (state === 'error' ? 'Không tải được tên' : '…')}</span>;
}

/** The lines of an order to read. */
export function LinesView({ lines }: { lines: readonly OrderLineDto[] }) {
  const option = useMemo<SdTableOption<OrderLineDto & { amount: number }>>(() => {
    const items = lines.map((line) => ({ ...line, amount: line.quantity * line.unitPrice }));
    return {
      type: 'local',
      items: () => items,
      paginate: { pageSize: 50 },
      // A few lines need no filter, neither under the titles nor above the cards.
      filter: { disabled: items.length <= 10 },
      // Nothing in these rows takes the focus, so a phone could not scroll the columns with a keyboard.
      mobile: {
        template: {
          data: () => ({ title: 'productId', highlight: 'amount', fields: ['quantity', 'unitPrice'] }),
        },
      },
      columns: [
        {
          field: 'productId',
          title: 'Sản phẩm',
          type: 'string',
          minWidth: '200px',
          cell: { templateRef: ({ item }) => <ProductName id={item.productId} /> },
        },
        { field: 'quantity', title: 'Số lượng', type: 'number', width: '110px' },
        { field: 'unitPrice', title: 'Đơn giá (₫)', type: 'number', width: '140px' },
        { field: 'amount', title: 'Thành tiền (₫)', type: 'number', width: '150px' },
      ],
    };
  }, [lines]);
  return (
    <SdSection title="Dòng hàng">
      <SdTable autoId="order-lines" option={option} />
    </SdSection>
  );
}
```

Service sở hữu cache và chia sẻ request theo ID; lỗi tra cứu không được giữ lại:

<!-- @source features/customer/services/customer.service.ts -->
```ts
import type { Filter, PagingReq, PagingRes } from '@sdcorejs/utils/models';
import { BaseApiService } from '../../../services/base-api.service.js';
import { RecordCache } from '../../../services/record-cache.js';
import { RecordChanges } from '../../../services/record-changes.js';
import type {
  CustomerActivityDto,
  CustomerCounts,
  CustomerDebtDto,
  CustomerDocumentDto,
  CustomerDto,
  CustomerListReq,
  CustomerListRes,
  CustomerOrderDto,
  CustomerSaveReq,
  CustomerSummaryDto,
} from './customer.model.js';

interface ReadOption {
  signal?: AbortSignal;
  timeout?: number;
}
/** The first records, or a page of a table. */
type RelationQuery<T> = number | PagingReq<T>;

export class CustomerService extends BaseApiService {
  /** Counts the saved and deleted records: the list reads again only after a change. */
  readonly changes = new RecordChanges();
  /** Records by ID for relations and for the chosen value of `CustomerSelect`. */
  readonly #details = new RecordCache((id: string) => this.detail(id));

  list(req: CustomerListReq): Promise<CustomerListRes> {
    return this.read<CustomerListRes>(this.apiUrl('customers'), { params: this.buildPagingReq(req) });
  }

  /** Customers by group for the score cards, with the same filters as the list. */
  counts(filters: readonly Filter<CustomerDto>[]): Promise<CustomerCounts> {
    return this.read<CustomerCounts>(this.apiUrl('customers', 'counts'), {
      params: { filters: JSON.stringify(filters) },
    });
  }

  detail(id: string, option?: ReadOption): Promise<CustomerDto> {
    return this.read<CustomerDto>(this.apiUrl('customers', id), option);
  }

  /** `detail(id)`, kept for as long as the screens are open. */
  cachedDetail(id: string): Promise<CustomerDto> {
    return this.#details.get(id);
  }

  async create(req: CustomerSaveReq): Promise<CustomerDto> {
    const customer = await this.api.post<CustomerDto>(this.apiUrl('customers'), req);
    this.changes.add();
    return customer;
  }

  async update(id: string, req: CustomerSaveReq): Promise<CustomerDto> {
    const customer = await this.api.put<CustomerDto>(this.apiUrl('customers', id), req);
    this.#changed(id);
    return customer;
  }

  async delete(id: string): Promise<void> {
    await this.api.delete(this.apiUrl('customers', id));
    this.#changed(id);
  }

  summary(id: string, option?: ReadOption): Promise<CustomerSummaryDto> {
    return this.read<CustomerSummaryDto>(this.apiUrl('customers', id, 'summary'), option);
  }

  orders(id: string, query?: RelationQuery<CustomerOrderDto>, option?: ReadOption) {
    return this.#relation(id, 'orders', query, option);
  }

  debts(id: string, query?: RelationQuery<CustomerDebtDto>, option?: ReadOption) {
    return this.#relation(id, 'debts', query, option);
  }

  documents(id: string, query?: RelationQuery<CustomerDocumentDto>, option?: ReadOption) {
    return this.#relation(id, 'documents', query, option);
  }

  activities(id: string, query?: RelationQuery<CustomerActivityDto>, option?: ReadOption) {
    return this.#relation(id, 'activities', query, option);
  }

  #relation<T>(
    id: string,
    relation: string,
    query: RelationQuery<T> = {},
    option?: ReadOption,
  ): Promise<PagingRes<T>> {
    const params = typeof query === 'number' ? { limit: query } : this.buildPagingReq(query);
    return this.read<PagingRes<T>>(this.apiUrl('customers', id, relation), { ...option, params });
  }

  #changed(id: string): void {
    this.#details.delete(id);
    this.changes.add();
  }
}
```

## Quy tắc

- MUST gọi service của đúng entity (`useApiService(ProductService)`); component không tự gọi HTTP.
- MUST không gọi API khi ID rỗng: `useResource(null, …)` không tải gì.
- MUST để service chia sẻ request theo ID; nhiều dòng cùng ID chỉ một request. Bản ghi vừa lưu bị bỏ khỏi cache.
- MUST phân biệt đang tải, lỗi và rỗng: tên không tải được không được hiện như một ô trống.
- SHOULD hiện placeholder của Core (`sdEmpty`, `SdView`) khi giá trị rỗng; không tự viết `--`.

## Lỗi hay gặp

- Gọi API ngay khi vẽ ô: mỗi lần vẽ lại là một request.
- Bắt lỗi tra cứu rồi trả `null` như thành công: người dùng thấy `--` thay vì biết là lỗi.
- Hiện ID thô thay cho tên.
