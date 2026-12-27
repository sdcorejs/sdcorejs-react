# Select

Chọn entity hoặc enum qua wrapper của feature sở hữu entity. Mẫu: `ProductSelect` và `CustomerSelect` (dòng đơn hàng, đầu đơn hàng), `ProductStatusSelect`, `CustomerTypeSelect`.

## Khi nào dùng / khi nào không

- Dùng wrapper mỗi khi một màn chọn entity của feature khác, hoặc chọn một enum của entity.
- Danh sách lựa chọn cố định chỉ dùng một lần trong chính feature (kênh bán của đơn hàng): `SdSelect` với hằng số trong `<entity>.model.ts` là đủ.

## Code mẫu

Entity: lựa chọn mới chỉ gồm bản ghi đang hoạt động (`SEARCH`); giá trị đã chọn tải theo ID (`VALUE`) nên bản ghi đã ngừng vẫn hiện khi cập nhật. Option hai dòng có avatar:

<!-- @source features/customer/components/customer-select.tsx -->
```tsx
import { useMemo } from 'react';
import type { Filter } from '@sdcorejs/utils/models';
import { SdAvatar } from '@sdcorejs/react/components/avatar';
import type { SdForm, SdSearch } from '@sdcorejs/react/forms/models';
import { SdSelect } from '@sdcorejs/react/forms/select';
import { useApiService } from '../../../core/pattern-runtime.js';
import type { CustomerDto } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';

export interface CustomerSelectProps {
  form?: SdForm;
  name?: string;
  label?: string;
  required?: boolean;
  inlineError?: string;
  autoId?: string;
  model: string | null | undefined;
  onModelChange: (id: string | null) => void;
}

/** Customers the user can choose, and the chosen ones by ID. */
function customerSearch(customers: CustomerService): SdSearch<CustomerDto> {
  return async (req) => {
    if (req.type === 'VALUE') {
      const ids = [req.value].flat().filter((id): id is string => typeof id === 'string' && !!id);
      return Promise.all(ids.map((id) => customers.cachedDetail(id)));
    }
    const { searchText } = req;
    const filters: Filter<CustomerDto>[] = [{ field: 'status', operator: 'EQUAL', data: 'active' }];
    if (searchText)
      filters.push({
        operator: 'OR',
        data: (['name', 'code', 'phone'] as const).map((field) => ({
          field,
          operator: 'CONTAIN',
          data: searchText,
        })),
      });
    return (await customers.list({ pageNumber: 0, pageSize: 20, filters })).items;
  };
}

/**
 * Chooses a customer on another screen, for example for an order. Only active customers can be chosen. The chosen value is
 * read by ID, so a customer who is no longer active still shows. Each choice has two lines: name, code and phone.
 */
export function CustomerSelect({ name = 'customerId', label = 'Khách hàng', ...props }: CustomerSelectProps) {
  const customers = useApiService(CustomerService);
  const search = useMemo(() => customerSearch(customers), [customers]);
  return (
    <SdSelect
      {...props}
      name={name}
      label={label}
      items={search}
      valueField="id"
      displayField="name"
      onModelChange={(id) => props.onModelChange(id as string | null)}
      renderItem={(item) => (
        <div className="sd-pattern-actions">
          <SdAvatar src={null} name={item.name} size={28} />
          <div className="sd-pattern-two-lines">
            <span>{item.name}</span>
            <small>
              {[item.code, item.phone, ...(item.status === 'inactive' ? ['Ngừng hoạt động'] : [])].join(
                ' · ',
              )}
            </small>
          </div>
        </div>
      )}
    />
  );
}
```

<!-- @source features/product/components/product-select.tsx -->
```tsx
import { useMemo } from 'react';
import type { Filter, Size } from '@sdcorejs/utils/models';
import type { SdForm, SdSearch } from '@sdcorejs/react/forms/models';
import { SdSelect } from '@sdcorejs/react/forms/select';
import { useApiService } from '../../../core/pattern-runtime.js';
import type { ProductDto } from '../services/product.model.js';
import { ProductService } from '../services/product.service.js';

export interface ProductSelectProps {
  form?: SdForm;
  name?: string;
  label?: string;
  'aria-label'?: string;
  required?: boolean;
  size?: Size;
  hideInlineError?: boolean;
  /** Error of the API for this field, for example `lines.0.productId`. */
  inlineError?: string;
  autoId?: string;
  model: string | null | undefined;
  onModelChange: (id: string | null) => void;
}

/** Products the user can choose, and the chosen ones by ID. */
function productSearch(products: ProductService): SdSearch<ProductDto> {
  return async (req) => {
    if (req.type === 'VALUE') {
      const ids = [req.value].flat().filter((id): id is string => typeof id === 'string' && !!id);
      return Promise.all(ids.map((id) => products.cachedDetail(id)));
    }
    const { searchText } = req;
    const filters: Filter<ProductDto>[] = [{ field: 'status', operator: 'EQUAL', data: 'active' }];
    if (searchText)
      filters.push({
        operator: 'OR',
        data: [
          { field: 'name', operator: 'CONTAIN', data: searchText },
          { field: 'code', operator: 'CONTAIN', data: searchText },
        ],
      });
    return (await products.list({ pageNumber: 0, pageSize: 20, filters })).items;
  };
}

/**
 * Chooses a product on another screen, for example on a line of an order. Only active products can be chosen. The chosen
 * value is read by ID, so a product that is no longer active still shows. Each choice has two lines: name, code and unit.
 */
export function ProductSelect({ name = 'productId', label = 'Sản phẩm', ...props }: ProductSelectProps) {
  const products = useApiService(ProductService);
  const search = useMemo(() => productSearch(products), [products]);
  return (
    <SdSelect
      {...props}
      name={name}
      label={label}
      items={search}
      valueField="id"
      displayField="name"
      onModelChange={(id) => props.onModelChange(id as string | null)}
      renderItem={(item) => (
        <div className="sd-pattern-two-lines">
          <span>{item.name}</span>
          <small>
            {[item.code, item.unit, ...(item.status === 'inactive' ? ['Ngừng hoạt động'] : [])].join(' · ')}
          </small>
        </div>
      )}
    />
  );
}
```

Enum: options và label thuộc model của feature:

<!-- @source features/product/components/product-status-select.tsx -->
```tsx
import type { SdForm } from '@sdcorejs/react/forms/models';
import { SdSelect } from '@sdcorejs/react/forms/select';
import { PRODUCT_STATUS_OPTIONS, type ProductStatus } from '../services/product.model.js';

export interface ProductStatusSelectProps {
  form?: SdForm;
  name?: string;
  label?: string;
  required?: boolean;
  model: ProductStatus | null | undefined;
  onModelChange: (status: ProductStatus) => void;
}

/** The status of a product. The choices and their labels belong to the feature, a screen only binds the value. */
export function ProductStatusSelect({
  name = 'status',
  label = 'Trạng thái',
  required = true,
  onModelChange,
  ...props
}: ProductStatusSelectProps) {
  return (
    <SdSelect
      {...props}
      name={name}
      label={label}
      items={PRODUCT_STATUS_OPTIONS}
      valueField="id"
      displayField="name"
      required={required}
      clearable={false}
      onModelChange={(status) => onModelChange(status as ProductStatus)}
    />
  );
}
```

## Quy tắc

- MUST đặt wrapper trong `components/` của feature sở hữu entity; màn dùng nó (đơn hàng) không tự gọi API của entity khác, không khai báo lại `items`, `valueField`, `displayField`.
- MUST tách lựa chọn mới (`SEARCH`, có điều kiện như đang hoạt động) với giá trị đã chọn (`VALUE`, tải theo ID kể cả bản ghi đã ngừng).
- MUST giữ hàm tìm kiếm ổn định bằng `useMemo`: hàm mới là một nguồn mới, giá trị đã chọn bị tải lại.
- MUST giữ option tối đa hai dòng: dòng đầu là tên, dòng hai là mã và thông tin phân biệt; trong bảng nhập liệu, giá trị đã chọn chỉ hiện gọn trong ô.
- SHOULD mở cho nơi dùng những thuộc tính nơi đó cần (`form`, `name`, `model`, `required`, `label`), không mở cả bộ thuộc tính của `SdSelect`.

## Lỗi hay gặp

- Lọc bản ghi đang hoạt động ở client cho cả giá trị đã chọn: đơn của khách đã ngừng mở ra ô trống.
- Gọi `detail(id)` cho từng option: dùng kết quả tìm kiếm cho danh sách, chỉ tải theo ID cho giá trị đã chọn.
