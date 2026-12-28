# Detail

Xem một bản ghi: `SdPageDetail`. Route mẫu: `/pattern/product/:id/detail` (section và `SdView`), `/pattern/order/:id/detail` (workflow duyệt, cột phụ quy trình), `/pattern/customer/:id/360` (hồ sơ nhiều tab).

## Khi nào dùng / khi nào không

- Dùng khi bản ghi có nhiều nhóm thông tin, quan hệ hoặc tác vụ nghiệp vụ.
- Bản ghi ngắn, xem nhanh ngay trên danh sách: dùng drawer chi tiết ([drawer](drawer.md)).
- Nhiều tab, bảng quan hệ lớn (hồ sơ 360°): luôn là trang, không đặt vào drawer.

## Code mẫu

Route tải bản ghi trước, rồi mới dựng trang và truyền bản ghi vào. Trang không gọi lại API chính. Lỗi 404, 403 hay mất kết nối hiện thay cho trang:

<!-- @source features/product/components/product-record.tsx -->
```tsx
import type { ReactNode } from 'react';
import { useApiService } from '../../../core/pattern-runtime.js';
import { PatternRecord, RECORD_TIMEOUT, recordOf } from '../../../core/routing/pattern-record.js';
import type { ProductDto } from '../services/product.model.js';
import { ProductService } from '../services/product.service.js';

/** Reads the product of the address before its page opens. A failure (404, 403, no answer) takes the place of the page. */
export function ProductRecord({
  id,
  children,
}: {
  id: string;
  children: (product: ProductDto) => ReactNode;
}) {
  const products = useApiService(ProductService);
  return (
    <PatternRecord
      recordKey={id}
      load={(signal) => recordOf(id, products.detail(id, { signal, timeout: RECORD_TIMEOUT }))}
    >
      {children}
    </PatternRecord>
  );
}
```

<!-- @source features/product/pages/detail.page.tsx -->
```tsx
import { SdButton } from '@sdcorejs/react/components/button';
import { SdSection } from '@sdcorejs/react/components/section';
import { SdView } from '@sdcorejs/react/components/view';
import { useSdFormat } from '@sdcorejs/react/pipes';
import { SdPageDetail } from '@sdcorejs/react/modules/layout';
import { SdPermission } from '@sdcorejs/react/modules/permission';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { productStatusBadge, type ProductDto } from '../services/product.model.js';

/** The product is read before the page opens: see `ProductRecord`. */
export default function DetailPage({ product }: { product: ProductDto }) {
  const { href, go } = usePatternRouter();
  const { number } = useSdFormat();
  const status = productStatusBadge(product.status);
  return (
    <SdPageDetail
      title={'Chi tiết sản phẩm #' + product.code}
      description={product.name}
      badges={[status]}
      backLink={href(['product'])}
      headerRight={
        <SdPermission permission="PATTERN_PRODUCT_U_UPDATE">
          <SdButton
            title="Cập nhật sản phẩm"
            prefixIcon="edit"
            type="fill"
            color="primary"
            autoId="product-update"
            onClick={() => go(href(['product', product.id, 'update']))}
          />
        </SdPermission>
      }
    >
      <div className="sd-pattern-stack">
        <SdSection title="Thông tin chung">
          <div className="sd-pattern-grid">
            <SdView label="Mã sản phẩm" display={product.code} />
            <SdView label="Tên sản phẩm" display={product.name} />
            <SdView label="Trạng thái" display={status.title} />
          </div>
        </SdSection>
        <SdSection title="Giá bán">
          <div className="sd-pattern-grid">
            <SdView label="Giá bán (₫)" display={number(product.price, 0)} />
            <SdView label="Đơn vị tính" display={product.unit} />
          </div>
        </SdSection>
      </div>
    </SdPageDetail>
  );
}
```

Hồ sơ [Record 360](record-360.md) mở Tổng quan mặc định. Các tab chi tiết nằm trong `subheader`, ghi trên URL và tải ở lần mở đầu tiên. Cập nhật mở drawer ngay trên hồ sơ ([drawer](drawer.md)), lưu xong hồ sơ hiện bản ghi API trả về:

<!-- @source features/customer/pages/profile.page.tsx -->
```tsx
import { useState, type ReactNode } from 'react';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdTab, SdTabGroup } from '@sdcorejs/react/components/tab';
import { SdPageDetail } from '@sdcorejs/react/modules/layout';
import { SdPermission, useSdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { queryOf, withQuery } from '../../../core/routing/pattern-address.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { useResource } from '../../../utils/use-resource.js';
import { ActivityView } from '../components/activity-view.js';
import { DebtsView } from '../components/debts-view.js';
import { DocumentsView } from '../components/documents-view.js';
import { OrdersView } from '../components/orders-view.js';
import { Overview, OverviewAside } from '../components/overview.js';
import { UpdateDrawer } from '../components/update-drawer.js';
import { customerStatusBadge, customerTypeName, type CustomerDto } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';

const TABS = [
  { key: 'overview', label: 'Tổng quan' },
  { key: 'orders', label: 'Đơn hàng' },
  { key: 'debts', label: 'Công nợ' },
  { key: 'documents', label: 'Tài liệu' },
  { key: 'activity', label: 'Hoạt động' },
] as const;
type TabKey = (typeof TABS)[number]['key'];

export interface CustomerPageProps {
  customer: CustomerDto;
  onSaved: (customer: CustomerDto) => void;
}

/**
 * The 360° profile. The address keeps the tab, so a link opens it. A tab loads when it is first opened and keeps its page
 * and filters after that.
 */
export default function ProfilePage({ customer, onSaved }: CustomerPageProps) {
  const customers = useApiService(CustomerService);
  const { hasPermission } = useSdPermission();
  const { url, href, go } = usePatternRouter();
  const [updating, setUpdating] = useState(false);
  const [version, setVersion] = useState(0);
  const { id } = customer;
  const summary = useResource(id, (signal) => customers.summary(id, { signal }));
  const totals = summary.state === 'ready' ? summary.value : undefined;

  const tabs = TABS.filter(({ key }) => key !== 'debts' || hasPermission('PATTERN_CUSTOMER_R_DEBTS'));
  const wanted = queryOf(url).get('tab');
  const active = tabs.find(({ key }) => key === wanted)?.key ?? 'overview';
  const [opened, setOpened] = useState<readonly TabKey[]>([active]);
  if (!opened.includes(active)) setOpened([...opened, active]);

  const overdue = totals?.overdueCount ?? 0;
  const badges: Partial<Record<TabKey, number>> = {
    orders: totals?.orderCount,
    documents: totals?.documentCount,
    debts: overdue || undefined,
  };
  const views: Record<TabKey, () => ReactNode> = {
    overview: () => <Overview customerId={id} version={version} summary={summary} />,
    orders: () => <OrdersView customerId={id} />,
    debts: () => <DebtsView customerId={id} />,
    documents: () => <DocumentsView customerId={id} />,
    activity: () => <ActivityView customerId={id} version={version} />,
  };
  return (
    <>
      <SdPageDetail
        width="wide"
        title={`Hồ sơ khách hàng #${customer.code}`}
        description={`${customer.name} · ${customerTypeName(customer.type)}`}
        badges={[customerStatusBadge(customer.status)]}
        backLink={href(['customer'])}
        headerRight={
          <SdPermission permission="PATTERN_CUSTOMER_U_UPDATE">
            <SdButton
              title="Cập nhật khách hàng"
              prefixIcon="edit"
              type="fill"
              color="primary"
              autoId="customer-profile-update"
              onClick={() => setUpdating(true)}
            />
          </SdPermission>
        }
        subheader={
          <SdTabGroup
            selectedIndex={tabs.findIndex(({ key }) => key === active)}
            onSelectedIndexChange={(index) => {
              const key = tabs[index]?.key;
              if (key && key !== active)
                go(withQuery(url, { tab: key === 'overview' ? null : key }), { replace: true });
            }}
          >
            {tabs.map(({ key, label }) => (
              <SdTab
                key={key}
                label={label}
                badge={badges[key]}
                badgeColor={key === 'debts' ? 'error' : null}
                ariaLabel={key === 'debts' && overdue ? `Công nợ, ${overdue} hóa đơn quá hạn` : undefined}
              />
            ))}
          </SdTabGroup>
        }
        aside={active === 'overview' && <OverviewAside customer={customer} />}
      >
        {tabs
          .filter(({ key }) => opened.includes(key))
          .map(({ key }) => (
            <div key={key} hidden={key !== active} data-customer-tab={key}>
              {views[key]()}
            </div>
          ))}
      </SdPageDetail>
      {updating && (
        <UpdateDrawer
          id={id}
          onSaved={(saved) => {
            onSaved(saved);
            summary.reload();
            setVersion((old) => old + 1);
          }}
          onClosed={() => setUpdating(false)}
        />
      )}
    </>
  );
}
```

## Quy tắc

- MUST đặt title "Chi tiết <entity> #<mã>", badge trạng thái cạnh title qua `badges` (tối đa hai: trạng thái trước, thuộc tính sau), mô tả ngắn ở dòng thứ hai. Không thay cả vùng trái bằng `headerLeft` chỉ để thêm nút ←: dùng `backLink` (E2).
- MUST tải bản ghi bằng `detail(id)` của service sở hữu entity trong một component bọc trang (`<entity>-record.tsx` dùng `PatternRecord`); không mở trang với bản ghi rỗng.
- MUST tải lại khi ID trên URL đổi: `PatternRecord` nhận `recordKey`, đổi khóa là một bản ghi khác. Request của ID cũ bị hủy.
- MUST đặt nút chính "Cập nhật <entity>" (`type="fill"`) ở `headerRight`; tối đa ba tác vụ cấp ngoài, từ tác vụ thứ ba gom vào menu của `SdButton` ([header-actions](header-actions.md)).
- MUST hiện tác vụ theo quyền (`SdPermission`) và theo trạng thái nghiệp vụ (biến tính trong component); quyền xem không suy ra quyền cập nhật.
- SHOULD chia thông tin theo `SdSection`; trong section dùng `SdView` cho field ngắn hoặc `SdSectionItem` cho dạng thuộc tính.
- SHOULD dùng `aside` cho thông tin phụ (quy trình duyệt, người phụ trách); dưới 1200px cột phụ xuống dưới thân.

## Lỗi hay gặp

- Tải bản ghi trong `useEffect` của chính trang: trang mở trước khi có dữ liệu, lỗi 404 hiện thành trang trống.
- Quên `key` khi trang giữ state riêng: mở bản ghi khác mà form hay tab vẫn là của bản ghi trước.
- Hiện ID quan hệ thay vì tên: xem [relation](relation.md).
- Tải mọi tab của hồ sơ 360° ngay khi mở trang: chậm và tốn request cho tab người dùng không xem.
