var e={"README.md":'# `@sdcorejs/react/modules/pattern`\n\nMàn mẫu theo entity, chạy trên Core thật với mock API. Mỗi màn là code React hoàn chỉnh trong `src/features/`. Tài liệu trong `docs/` giữ quy tắc và lý do; mọi khối code trong đó được trích từ `features/` (`npm run pattern:docs`), nên không có code minh họa tách rời code chạy thật.\n\nĐọc theo thứ tự: README này → `docs/<pattern>.md` của loại màn cần làm → thư mục `features/<entity>/` gần nhất. Nút **Xem source** của màn mẫu hiện cả ba. Code hiện ở đó import Core từ gói `@sdcorejs/react`. Chép một feature thì chép kèm phần dùng chung mà gói không export, lấy ở [repository](https://github.com/sdcorejs/sdcorejs-react/tree/main/projects/sdcorejs-react/modules/pattern/src): `core/routing`, `core/pattern-runtime.ts`, `services`, `utils` và đoạn tương ứng của `pattern.scss`.\n\n## Chọn pattern theo loại màn\n\n| Loại màn | Pattern | Thành phần | Route mẫu |\n| --- | --- | --- | --- |\n| Danh sách có bảng | [list](docs/list.md) | `SdPageList` + `SdTable` | `product`, `order`, `customer`, `category` |\n| Xem một bản ghi | [detail](docs/detail.md) | `SdPageDetail` | `product/:id/detail`, `order/:id/detail`, `customer/:id/360` |\n| Hồ sơ khách hàng, nhiều quan hệ | [record-360](docs/record-360.md) | Tab Tổng quan hoặc mục lục và bản in | `customer/:id/360`, `customer/:id/sheet` |\n| Tạo / cập nhật một bước | [form](docs/form.md) | `SdPageForm` (`toc` khi nhiều nhóm) | `product/create`, `order/create`, `settings` |\n| Quy trình nhiều bước | [flow](docs/flow.md) | `SdPage` hẹp + `SdStepper`, nút bước ở footer | `import`, `partner/create` |\n| Xem / sửa ngay trên danh sách | [drawer](docs/drawer.md) | `SdSideDrawer` dựng khi mở, không đổi URL | `customer`, `category` |\n| Xử lý nhanh từng mục | [split](docs/split.md) | `SdPageList detail="none"` + `SdSplitter` | `approval` |\n| Chọn entity / enum | [select](docs/select.md) | wrapper `<Entity>Select` của feature sở hữu entity | `ProductSelect`, `CustomerSelect` |\n| Hiện quan hệ theo ID | [relation](docs/relation.md) | `useResource` + `cachedDetail(id)` | tên sản phẩm, điện thoại khách |\n| Nút ở header | [header-actions](docs/header-actions.md) | `headerRight`, menu của `SdButton` | `product` (menu Nhập/Xuất) |\n| Đang tải, rỗng, lỗi, thiếu quyền | [states](docs/states.md) | `SdTable`, `SdDataState`, `PatternRecord`, quyền của route | mọi route |\n\nKhông có loại màn phù hợp: dùng `SdPage` và ghép các pattern trên. Có màn thứ ba cùng loại mới tách thành component hoặc pattern riêng.\n\n## Gắn vào ứng dụng\n\nDựng `SdPatternRoutes` cho mọi địa chỉ dưới một đường dẫn, bên trong `SdPatternProvider`, trong một phần tử có chiều cao:\n\n```tsx\n<SdPatternProvider configuration={{ mockApi: true }}>\n  <SdPatternRoutes basePath="/pattern" />\n</SdPatternProvider>\n```\n\nĐịa chỉ và điều hướng lấy từ `SdNavigationProvider` của ứng dụng, nên dùng được với mọi router. Mock API chỉ trả lời request của màn mẫu; vai trò và quyền mẫu cũng chỉ có dưới `SdPatternProvider`, không đụng tới quyền của ứng dụng. `mockApi: false` + `apiBaseUrl` cho service gọi API thật. Lỗi tải bản ghi (404, 403, mất kết nối) hiện ngay tại chỗ kèm nút quay về danh sách, hoặc do `renderFailure` vẽ; `forbiddenUrl` là trang mở khi vai trò thiếu quyền vào route.\n\nThanh công cụ dưới cùng của `/pattern` (vai trò, độ trễ, lỗi giả lập, khôi phục dữ liệu, xem source) và drawer "Tùy chỉnh hiển thị" của `/pattern/order` thuộc `core/pattern-shell`, không phải code của feature: không chép sang màn thật.\n\n## Cấu trúc một feature\n\n```text\nfeatures/<entity>/\n  routes.tsx                    các route của feature, quyền, trang con\n  services/<entity>.model.ts    DTO, Req, const/enum, badge\n  services/<entity>.service.ts  gọi API qua BaseApiService; không biết có mock hay không\n  pages/<tên>.page.tsx          trang có route\n  components/                   -form, -view, -select, -record, *-drawer của entity (drawer không có route)\n```\n\nTên feature đã có trong đường dẫn, không lặp lại trong tên file bên trong. Dựng feature mới: chép thư mục entity gần nhất rồi đổi tên.\n\nPhần dùng chung cho các feature: `core/routing` (route, tải bản ghi, địa chỉ), `core/pattern-runtime` (`useApiService`), `services` (gọi API, đếm thay đổi, cache quan hệ) và `utils` (`useRecordForm`, `useFormDrawer`, `useResource`, lỗi API). Ứng dụng thật thay `usePatternRouter` bằng router của mình và `useApiService` bằng cách cấp service của mình.\n\n## Quyết định đã chốt\n\n| Mã | Quyết định |\n| --- | --- |\n| E1 | Danh sách vừa khít màn hình, không có scrollbar ngoài; chỉ vùng dữ liệu của bảng cuộn. Feature không viết chiều cao hay SCSS cho danh sách. |\n| E2 | `backLink` hiện nút ← trước title; title, mô tả và tối đa hai badge truyền qua props. |\n| E3 | Nút Lưu của trang nằm ở `headerRight`; drawer và flow đặt nút ở footer. |\n| E4 | Drawer chỉ đóng bằng X (cùng Esc, backdrop); không có nút Đóng/Hủy thường trực. |\n| E5 | Dùng "Cập nhật <entity>", không dùng "Chỉnh sửa". |\n| E6 | Mỗi field chỉ một chỗ lọc: một ô của Search bar (`filter.search.filters`) hoặc filter dưới cột. Từ khóa và các ô của Search bar nằm chung một hàng. |\n| E7 | Giữ mặc định `hideInlineFilter: false`; màn ít dữ liệu dùng `\'auto\'`; không dùng `true`. |\n| E8 | Flow là pattern: `SdPage` + `SdStepper`, giữ dữ liệu khi đổi bước. |\n| E9 | Drawer 480px mặc định, 600px cho chi tiết và form thường, tối đa 800px. |\n| E10 | Code trong tài liệu được trích từ `features/`; khối lệch code thì kiểm tra trong CI thất bại. |\n| E11 | Tài liệu không ghi chú theo version; khác biệt giữa version ghi ở CHANGELOG. |\n| E12 | `features/*` dùng cùng tên thư mục với bản Angular, để hai bên đối chiếu được. |\n| E13 | Sau lưu: trang sang chi tiết, drawer đóng và danh sách tải lại. Lưu lỗi: focus field lỗi đầu tiên, lỗi API gắn vào field. Xóa, duyệt, từ chối, mọi tác vụ đổi trạng thái đều hỏi xác nhận, cả từng bản ghi lẫn hàng loạt; hàng loạt báo kết quả từng phần và cho thử lại phần lỗi. |\n| E14 | Màn đọc query param của chính nó từ địa chỉ hiện tại mỗi lần vẽ, không đọc một lần lúc mở. Bản ghi cần tab riêng thì định danh nằm trong path. Bảng, tab, anchor, thanh view muốn giữ state qua link thì bật `syncQueryParams` (cần `autoId`), không tự ghi query. |\n\n## Mã quyền\n\n`PATTERN_<ENTITY>_<R|C|U|D>_<ACTION>`: R đọc, C tạo, U đổi một bản ghi (cập nhật và mọi tác vụ trạng thái), D xóa. Feature ghi thẳng mã trong `permission` của route và của `SdPermission`; vai trò mẫu (Quản trị, Nhân viên không xóa không duyệt, Chỉ xem) nằm trong `core/permission`.\n\n## Đóng góp\n\nThêm hoặc sửa một màn mẫu:\n\n- [ ] Route trong `features/<entity>/routes.tsx` và dòng trong mục lục `/pattern` (`core/pattern-shell/catalog`).\n- [ ] Resource của mock API trong `core/mock-api/resources`, seed cố định.\n- [ ] Mã quyền mới có trong `core/permission/pattern-permission.ts`; mã không còn dùng thì xóa.\n- [ ] Tài liệu trong `docs/` trỏ tới file của feature bằng marker `@source`; chạy `npm run pattern:docs` (cập nhật cả nội dung của nút Xem source).\n- [ ] Feature chỉ import phần công khai của Core: `pattern:docs` báo lỗi khi một đường dẫn không có trong `exports` của gói.\n- [ ] Playwright cho route trong `e2e/pattern.spec.ts`.\n- [ ] Quy tắc review: không có chiều cao hay `overflow` tự viết trong danh sách, không có `hideInlineFilter: true`, không có nút Đóng thường trực trong drawer, không có chữ "Chỉnh sửa".\n',"docs/detail.md":`# Detail

Xem một bản ghi: \`SdPageDetail\`. Route mẫu: \`/pattern/product/:id/detail\` (section và \`SdView\`), \`/pattern/order/:id/detail\` (workflow duyệt, cột phụ quy trình), \`/pattern/customer/:id/360\` (hồ sơ nhiều tab).

## Khi nào dùng / khi nào không

- Dùng khi bản ghi có nhiều nhóm thông tin, quan hệ hoặc tác vụ nghiệp vụ.
- Bản ghi ngắn, xem nhanh ngay trên danh sách: dùng drawer chi tiết ([drawer](drawer.md)).
- Nhiều tab, bảng quan hệ lớn (hồ sơ 360°): luôn là trang, không đặt vào drawer.

## Code mẫu

Route tải bản ghi trước, rồi mới dựng trang và truyền bản ghi vào. Trang không gọi lại API chính. Lỗi 404, 403 hay mất kết nối hiện thay cho trang:

<!-- @source features/product/components/product-record.tsx -->
\`\`\`tsx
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
\`\`\`

<!-- @source features/product/pages/detail.page.tsx -->
\`\`\`tsx
import { SdButton } from '@sdcorejs/react/components/button';
import { SdSection } from '@sdcorejs/react/components/section';
import { SdView } from '@sdcorejs/react/components/view';
import { useSdFormat } from '@sdcorejs/react/pipes';
import { SdPageDetail } from '@sdcorejs/react/modules/layout';
import { SdPermission } from '@sdcorejs/react/modules/permission';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { productStatusBadge, type ProductDto } from '../services/product.model.js';

/** The product is read before the page opens: see \`ProductRecord\`. */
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
\`\`\`

Hồ sơ [Record 360](record-360.md) mở Tổng quan mặc định. Các tab chi tiết nằm trong \`subheader\`, ghi trên URL và tải ở lần mở đầu tiên. Cập nhật mở drawer ngay trên hồ sơ ([drawer](drawer.md)), lưu xong hồ sơ hiện bản ghi API trả về:

<!-- @source features/customer/pages/profile.page.tsx -->
\`\`\`tsx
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
        title={\`Hồ sơ khách hàng #\${customer.code}\`}
        description={\`\${customer.name} · \${customerTypeName(customer.type)}\`}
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
                ariaLabel={key === 'debts' && overdue ? \`Công nợ, \${overdue} hóa đơn quá hạn\` : undefined}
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
\`\`\`

## Quy tắc

- MUST đặt title "Chi tiết <entity> #<mã>", badge trạng thái cạnh title qua \`badges\` (tối đa hai: trạng thái trước, thuộc tính sau), mô tả ngắn ở dòng thứ hai. Không thay cả vùng trái bằng \`headerLeft\` chỉ để thêm nút ←: dùng \`backLink\` (E2).
- MUST tải bản ghi bằng \`detail(id)\` của service sở hữu entity trong một component bọc trang (\`<entity>-record.tsx\` dùng \`PatternRecord\`); không mở trang với bản ghi rỗng.
- MUST tải lại khi ID trên URL đổi: \`PatternRecord\` nhận \`recordKey\`, đổi khóa là một bản ghi khác. Request của ID cũ bị hủy.
- MUST đặt nút chính "Cập nhật <entity>" (\`type="fill"\`) ở \`headerRight\`; tối đa ba tác vụ cấp ngoài, từ tác vụ thứ ba gom vào menu của \`SdButton\` ([header-actions](header-actions.md)).
- MUST hiện tác vụ theo quyền (\`SdPermission\`) và theo trạng thái nghiệp vụ (biến tính trong component); quyền xem không suy ra quyền cập nhật.
- SHOULD chia thông tin theo \`SdSection\`; trong section dùng \`SdView\` cho field ngắn hoặc \`SdSectionItem\` cho dạng thuộc tính.
- SHOULD dùng \`aside\` cho thông tin phụ (quy trình duyệt, người phụ trách); dưới 1200px cột phụ xuống dưới thân.

## Lỗi hay gặp

- Tải bản ghi trong \`useEffect\` của chính trang: trang mở trước khi có dữ liệu, lỗi 404 hiện thành trang trống.
- Quên \`key\` khi trang giữ state riêng: mở bản ghi khác mà form hay tab vẫn là của bản ghi trước.
- Hiện ID quan hệ thay vì tên: xem [relation](relation.md).
- Tải mọi tab của hồ sơ 360° ngay khi mở trang: chậm và tốn request cho tab người dùng không xem.
`,"docs/drawer.md":`# Drawer

Xem, tạo, cập nhật ngay trên danh sách: \`SdSideDrawer\` được dựng khi mở trên màn đang hiện, không đổi URL. Mẫu: \`/pattern/customer\` (chi tiết, tạo, cập nhật; cập nhật cũng mở từ hồ sơ 360°), \`/pattern/category\` (tạo danh mục gốc và danh mục con, cập nhật).

## Khi nào dùng / khi nào không

- Dùng khi người dùng cần giữ ngữ cảnh danh sách: xem nhanh, sửa vài field, tạo bản ghi con.
- Nhiều tab, bảng quan hệ lớn, form nhiều bước hoặc rộng hơn 800px: dùng trang ([detail](detail.md), [form](form.md)). Trang là route con, có URL riêng.
- Chi tiết cần link chia sẻ được: làm trang chi tiết (route con). \`/pattern/order\` cho trang đó hiện trong drawer bằng \`SdPageList detail="drawer"\` ([list](list.md)); đó là trang chi tiết đổi cách hiện, không phải drawer của pattern này.

## Code mẫu

Màn danh sách giữ drawer đang mở trong một state và chỉ dựng drawer khi có; mỗi lần mở là một drawer mới, đóng thì gỡ khỏi màn. Chi tiết sang cập nhật thay drawer này bằng drawer kia:

<!-- @source features/customer/pages/list.page.tsx -->
\`\`\`tsx
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Filter } from '@sdcorejs/utils/models';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdTable, type SdTableOption, type SdTableRef } from '@sdcorejs/react/components/table';
import { SdPageList } from '@sdcorejs/react/modules/layout';
import { SdPermission, useSdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { ReloadAfterChanges } from '../../../services/record-changes.js';
import { CreateDrawer } from '../components/create-drawer.js';
import { DetailDrawer } from '../components/detail-drawer.js';
import { SummaryCards } from '../components/summary-cards.js';
import { UpdateDrawer } from '../components/update-drawer.js';
import {
  CUSTOMER_STATUS_OPTIONS,
  CUSTOMER_TYPE_OPTIONS,
  customerStatusBadge,
  type CustomerCounts,
  type CustomerDto,
  type CustomerSegment,
  type CustomerStatus,
} from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';

/** What the chosen score card asks for. */
const SEGMENT_FILTER: Readonly<Record<CustomerSegment, Filter<CustomerDto>>> = {
  individual: { field: 'type', operator: 'EQUAL', data: 'individual' },
  business: { field: 'type', operator: 'EQUAL', data: 'business' },
  vip: { field: 'tier', operator: 'EQUAL', data: 'vip' },
};

/** The drawer over the list. */
type CustomerDrawer =
  { readonly type: 'create' } | { readonly type: 'detail' | 'update'; readonly id: string };

/**
 * The list of customers. Detail, create and update open in a drawer and leave the address alone. \`child\` is the 360°
 * profile or the sheet, in the place of the list.
 */
export default function ListPage({ child }: { child: ReactNode }) {
  const customers = useApiService(CustomerService);
  const { hasPermission } = useSdPermission();
  const { href, go } = usePatternRouter();
  const table = useRef<SdTableRef<CustomerDto>>(null);
  const [segment, setSegment] = useState<CustomerSegment | null>(null);
  const [counts, setCounts] = useState<CustomerCounts | null>(null);
  const [drawer, setDrawer] = useState<CustomerDrawer | null>(null);
  const canOpenDetail = hasPermission('PATTERN_CUSTOMER_R_DETAIL');
  // The update takes the place of the detail, so the list keeps who opened the first of them.
  const opener = useRef<HTMLElement>(null);

  // The option stays the same for another group, so the table keeps its filters and its page size.
  const chosen = useRef(segment);
  useEffect(() => {
    if (chosen.current === segment) return;
    chosen.current = segment;
    table.current?.reloadFirstPage();
  }, [segment]);

  const option = useMemo<SdTableOption<CustomerDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items(_, req) {
        const filters = req.filters ?? [];
        // The numbers on the cards follow the filters of the table, without the chosen group.
        customers.counts(filters).then(setCounts, () => undefined);
        return customers.list({
          ...req,
          filters: chosen.current ? [...filters, SEGMENT_FILTER[chosen.current]] : filters,
        });
      },
      sort: { enable: true },
      filter: {
        search: {
          containFields: ['code', 'name', 'phone'],
          placeholder: 'Tìm theo mã, tên hoặc số điện thoại',
        },
      },
      columns: [
        {
          field: 'code',
          title: 'Mã khách hàng',
          type: 'string',
          width: '150px',
          sortable: true,
          cell: {
            templateRef: ({ item }) =>
              canOpenDetail ? (
                <button
                  type="button"
                  className="sd-pattern-link"
                  onClick={(event) => {
                    opener.current = event.currentTarget;
                    setDrawer({ type: 'detail', id: item.id });
                  }}
                >
                  {item.code}
                </button>
              ) : (
                item.code
              ),
          },
        },
        { field: 'name', title: 'Tên khách hàng', type: 'string', minWidth: '220px', sortable: true },
        {
          field: 'type',
          title: 'Loại',
          type: 'values',
          width: '140px',
          option: { items: CUSTOMER_TYPE_OPTIONS, valueField: 'id', displayField: 'name' },
          // The score cards filter by type. A field has one place to filter.
          filter: { disabled: true },
        },
        { field: 'phone', title: 'Điện thoại', type: 'string', width: '140px' },
        { field: 'email', title: 'Email', type: 'string', minWidth: '200px' },
        { field: 'debt', title: 'Công nợ (₫)', type: 'number', width: '150px', sortable: true },
        {
          field: 'status',
          title: 'Trạng thái',
          type: 'values',
          width: '170px',
          option: { items: CUSTOMER_STATUS_OPTIONS, valueField: 'id', displayField: 'name' },
          useBadge: (status) => customerStatusBadge(status as CustomerStatus),
        },
      ],
    }),
    [customers, canOpenDetail],
  );

  const close = () => setDrawer(null);
  return (
    <>
      <SdPageList
        title="Khách hàng"
        description="Khách cá nhân và doanh nghiệp đang giao dịch."
        child={child}
        headerRight={
          <SdPermission permission="PATTERN_CUSTOMER_C_CREATE">
            <SdButton
              title="Tạo khách hàng"
              prefixIcon="add"
              type="fill"
              color="primary"
              autoId="customer-create"
              onClick={() => setDrawer({ type: 'create' })}
            />
          </SdPermission>
        }
      >
        {/* The list reads again after a save, once the drawer is gone. */}
        <ReloadAfterChanges changes={customers.changes} table={table} waits={!!drawer} />
        <SummaryCards counts={counts} segment={segment} onSegmentChange={setSegment} />
        <SdTable ref={table} autoId="customer-list" option={option} />
      </SdPageList>
      {drawer?.type === 'create' && <CreateDrawer onClosed={close} />}
      {drawer?.type === 'detail' && (
        <DetailDrawer
          id={drawer.id}
          onUpdate={() => setDrawer({ type: 'update', id: drawer.id })}
          onProfile={() => {
            close();
            go(href(['customer', drawer.id, '360']));
          }}
          onClosed={close}
        />
      )}
      {drawer?.type === 'update' && (
        <UpdateDrawer
          id={drawer.id}
          onClosed={() => {
            close();
            opener.current?.focus();
          }}
        />
      )}
    </>
  );
}
\`\`\`

Chi tiết trong drawer: nhận \`id\`, tự tải bằng \`detail(id)\` và hiện trạng thái tải, lỗi bằng \`SdDataState\`; footer có Hồ sơ 360° và Cập nhật, Xóa là icon đỏ cạnh X, chỉ đóng bằng X:

<!-- @source features/customer/components/detail-drawer.tsx -->
\`\`\`tsx
import { useState } from 'react';
import { SdBadge } from '@sdcorejs/react/components/badge';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdDataState } from '@sdcorejs/react/components/data-state';
import { SdSideDrawer } from '@sdcorejs/react/components/side-drawer';
import { useSdConfirm } from '@sdcorejs/react/services/confirm';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { RECORD_TIMEOUT } from '../../../core/routing/pattern-record.js';
import { apiErrorMessage, recordFailure } from '../../../utils/api-error.js';
import { useResource } from '../../../utils/use-resource.js';
import { customerStatusBadge, customerTypeName } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';
import { CustomerView } from './customer-view.js';

export interface DetailDrawerProps {
  id: string;
  /** The list shows the drawer that updates in place of this one, so two never lie over each other. */
  onUpdate: () => void;
  /** The list closes this drawer and opens the page of the profile. */
  onProfile: () => void;
  onClosed: () => void;
}

/**
 * The details of a customer in a drawer over the list. It opens at once and reads the record itself, not the row of the
 * table. Deleting is rare and cannot be undone: a red icon in the header, next to the close button. The footer has what
 * is used often. There is no button to close: the header has one.
 */
export function DetailDrawer({ id, onUpdate, onProfile, onClosed }: DetailDrawerProps) {
  const customers = useApiService(CustomerService);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const [open, setOpen] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const {
    state,
    value: customer,
    error,
    reload,
  } = useResource(id, (signal) => customers.detail(id, { signal, timeout: RECORD_TIMEOUT }));

  const failure = recordFailure(error);

  async function remove() {
    if (!customer) return;
    try {
      await confirm.confirm(\`Xóa khách hàng \${customer.name}? Thao tác không hoàn tác được.\`, {
        title: 'Xóa khách hàng',
        yesTitle: 'Xóa',
        noTitle: 'Không xóa',
        yesButtonColor: 'error',
      });
    } catch {
      return;
    }
    setDeleting(true);
    try {
      await customers.delete(customer.id);
      notify.success(\`Đã xóa khách hàng \${customer.name}.\`);
      setOpen(false);
    } catch (error) {
      notify.error(apiErrorMessage(error, 'Không xóa được khách hàng.'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <SdSideDrawer
      open={open}
      onOpenChange={setOpen}
      width="600px"
      autoId="customer-detail"
      title="Chi tiết khách hàng"
      headerLeft={
        customer && (
          <div className="sd-pattern-two-lines">
            <span className="sd-pattern-actions">
              <span>{\`Chi tiết khách hàng #\${customer.code}\`}</span>
              <SdBadge {...customerStatusBadge(customer.status)} />
            </span>
            <small>{\`\${customerTypeName(customer.type)} · \${customer.phone}\`}</small>
          </div>
        )
      }
      headerRight={
        <SdPermission permission="PATTERN_CUSTOMER_D_DELETE">
          <SdButton
            prefixIcon="delete"
            tooltip="Xóa khách hàng"
            type="text"
            color="error"
            autoId="customer-delete"
            disabled={!customer}
            loading={deleting}
            onClick={() => void remove()}
          />
        </SdPermission>
      }
      onClosed={onClosed}
      footer={
        <>
          <SdButton
            title="Hồ sơ 360°"
            prefixIcon="contact_page"
            type="outline"
            autoId="customer-profile"
            disabled={!customer}
            onClick={onProfile}
          />
          <SdPermission permission="PATTERN_CUSTOMER_U_UPDATE">
            <SdButton
              title="Cập nhật khách hàng"
              prefixIcon="edit"
              type="fill"
              color="primary"
              autoId="customer-update"
              disabled={!customer}
              onClick={onUpdate}
            />
          </SdPermission>
        </>
      }
    >
      <SdDataState
        state={state === 'ready' ? 'success' : state === 'error' ? failure : 'loading'}
        retryable={failure === 'error'}
        onRetry={reload}
      >
        {customer && <CustomerView customer={customer} />}
      </SdDataState>
    </SdSideDrawer>
  );
}
\`\`\`

Cập nhật trong drawer: \`useFormDrawer\` hỏi trước khi bỏ thay đổi, lưu xong báo \`onSaved\` rồi đóng drawer, danh sách tải lại, focus trở về dòng:

<!-- @source features/customer/components/update-drawer.tsx -->
\`\`\`tsx
import { SdButton } from '@sdcorejs/react/components/button';
import { SdDataState } from '@sdcorejs/react/components/data-state';
import { SdSideDrawer } from '@sdcorejs/react/components/side-drawer';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { useApiService } from '../../../core/pattern-runtime.js';
import { RECORD_TIMEOUT } from '../../../core/routing/pattern-record.js';
import { useFormDrawer } from '../../../utils/use-form-drawer.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { useResource } from '../../../utils/use-resource.js';
import type { CustomerDto } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';
import { CustomerForm, customerFormValue, customerSaveReq, EMPTY_CUSTOMER } from './customer-form.js';

export interface UpdateDrawerProps {
  id: string;
  /** The record that the save returned. The page that shows the customer takes it over. */
  onSaved?: (customer: CustomerDto) => void;
  onClosed: () => void;
}

/**
 * Updates a customer in a drawer, over the list or the 360° profile. It opens at once and reads the record itself, not
 * the row of the table. The focus goes back to where the drawer was opened.
 */
export function UpdateDrawer({ id, onSaved, onClosed }: UpdateDrawerProps) {
  const customers = useApiService(CustomerService);
  const notify = useSdNotify();
  const record = useRecordForm({
    id: 'customer-update',
    initial: EMPTY_CUSTOMER,
    save: (value) => customers.update(id, customerSaveReq(value)),
    onSaved(customer) {
      notify.success('Đã cập nhật khách hàng.');
      onSaved?.(customer);
      close();
    },
  });
  const { reset } = record.draft;
  const { state, value, reload } = useResource(id, async (signal) => {
    const customer = await customers.detail(id, { signal, timeout: RECORD_TIMEOUT });
    reset(customerFormValue(customer));
    return customer;
  });
  const { drawer, close } = useFormDrawer({ dirty: record.draft.dirty, saving: record.saving });
  return (
    <SdSideDrawer
      {...drawer}
      title={'Cập nhật khách hàng' + (value ? ' #' + value.code : '')}
      width="600px"
      autoId="customer-update"
      onClosed={onClosed}
      footer={
        <SdButton
          title="Lưu"
          prefixIcon="save"
          type="fill"
          color="primary"
          autoId="customer-save"
          disabled={!value}
          loading={record.saving}
          onClick={() => void record.submit()}
        />
      }
    >
      <SdDataState state={state === 'ready' ? 'success' : state} retryable onRetry={reload}>
        {value && <CustomerForm record={record} />}
      </SdDataState>
    </SdSideDrawer>
  );
}
\`\`\`

Form ba nhóm, nhóm còn lỗi có \`SdInform\` cảnh báo ngay trong nhóm:

<!-- @source features/customer/components/customer-form.tsx -->
\`\`\`tsx
import type { ReactNode } from 'react';
import { SdInform } from '@sdcorejs/react/components/inform';
import { SdSection } from '@sdcorejs/react/components/section';
import { SdInput } from '@sdcorejs/react/forms/input';
import { SdSwitch } from '@sdcorejs/react/forms/switch';
import { SdTextarea } from '@sdcorejs/react/forms/textarea';
import type { RecordForm } from '../../../utils/use-record-form.js';
import type { CustomerDto, CustomerSaveReq, CustomerType } from '../services/customer.model.js';
import { CustomerTypeSelect } from './customer-type-select.js';

/** What the form shows. VIP and active are switches here, and text in the request. */
export interface CustomerFormValue {
  readonly name: string;
  readonly type: CustomerType;
  readonly taxCode: string;
  readonly vip: boolean;
  readonly email: string;
  readonly phone: string;
  readonly address: string;
  readonly active: boolean;
  readonly note: string;
}

export const EMPTY_CUSTOMER: CustomerFormValue = {
  name: '',
  type: 'individual',
  taxCode: '',
  vip: false,
  email: '',
  phone: '',
  address: '',
  active: true,
  note: '',
};

export const customerFormValue = (customer: CustomerDto): CustomerFormValue => ({
  name: customer.name,
  type: customer.type,
  taxCode: customer.taxCode ?? '',
  vip: customer.tier === 'vip',
  email: customer.email,
  phone: customer.phone,
  address: customer.address,
  active: customer.status === 'active',
  note: customer.note ?? '',
});

export const customerSaveReq = ({
  vip,
  active,
  taxCode,
  note,
  ...value
}: CustomerFormValue): CustomerSaveReq => ({
  ...value,
  tier: vip ? 'vip' : 'standard',
  status: active ? 'active' : 'inactive',
  // Only a business has a tax code.
  taxCode: value.type === 'business' ? taxCode : null,
  note: note || null,
});

interface GroupProps {
  title: string;
  /** Shown while a field of the group stops the save. */
  warning?: string;
  autoId?: string;
  children: ReactNode;
}
function Group({ title, warning, autoId, children }: GroupProps) {
  return (
    <SdSection title={title}>
      <div className="sd-pattern-fields">
        {warning && <SdInform warning description={warning} autoId={autoId} />}
        {children}
      </div>
    </SdSection>
  );
}

/** The customer form in three groups, for the drawers that create and update. */
export function CustomerForm({ record }: { record: RecordForm<CustomerFormValue> }) {
  const { form, draft, errors, wrong, host } = record;
  const { value, patch } = draft;
  const stops = (...fields: (keyof CustomerFormValue)[]) => fields.some((field) => wrong.includes(field));
  return (
    <div ref={host} className="sd-pattern-stack">
      <Group
        title="Thông tin chung"
        warning={stops('name', 'type', 'taxCode', 'vip') ? 'Kiểm tra tên và loại khách hàng.' : undefined}
        autoId="customer-general-warning"
      >
        <SdInput
          form={form}
          name="name"
          label="Tên khách hàng"
          autoId="customer-name"
          model={value.name}
          onModelChange={(name) => patch({ name: name ?? '' })}
          inlineError={errors['name']}
          maxlength={120}
          required
        />
        <CustomerTypeSelect form={form} model={value.type} onModelChange={(type) => patch({ type })} />
        {value.type === 'business' && (
          <SdInput
            form={form}
            name="taxCode"
            label="Mã số thuế"
            autoId="customer-tax-code"
            model={value.taxCode}
            onModelChange={(taxCode) => patch({ taxCode: taxCode ?? '' })}
            inlineError={errors['taxCode']}
            maxlength={14}
            required
          />
        )}
        <SdSwitch
          form={form}
          name="vip"
          label="Khách VIP"
          model={value.vip}
          onModelChange={(vip) => patch({ vip: !!vip })}
        />
      </Group>
      <Group
        title="Liên hệ"
        warning={stops('email', 'phone', 'address') ? 'Kiểm tra email và số điện thoại.' : undefined}
        autoId="customer-contact-warning"
      >
        <SdInput
          form={form}
          name="email"
          label="Email"
          autoId="customer-email"
          model={value.email}
          onModelChange={(email) => patch({ email: email ?? '' })}
          inlineError={errors['email']}
          pattern="EMAIL"
          required
        />
        <SdInput
          form={form}
          name="phone"
          label="Điện thoại"
          autoId="customer-phone"
          model={value.phone}
          onModelChange={(phone) => patch({ phone: phone ?? '' })}
          inlineError={errors['phone']}
          maxlength={15}
          required
        />
        <SdInput
          form={form}
          name="address"
          label="Địa chỉ"
          autoId="customer-address"
          model={value.address}
          onModelChange={(address) => patch({ address: address ?? '' })}
          maxlength={200}
        />
      </Group>
      <Group title="Khác">
        <SdSwitch
          form={form}
          name="active"
          label="Đang hoạt động"
          model={value.active}
          onModelChange={(active) => patch({ active: !!active })}
        />
        <SdTextarea
          form={form}
          name="note"
          label="Ghi chú"
          model={value.note}
          onModelChange={(note) => patch({ note: note ?? '' })}
          maxlength={500}
        />
      </Group>
    </div>
  );
}
\`\`\`

Drawer không có route; chỉ hồ sơ 360° (trang) là route con. Mỗi form khai báo thay đổi chưa lưu bằng \`useSdUnsavedChanges\`, nên Back của trình duyệt lúc drawer còn thay đổi vẫn hỏi:

<!-- @source features/customer/routes.tsx -->
\`\`\`tsx
import { lazy } from 'react';
import type { PatternRoute } from '../../core/routing/pattern-route.js';
import { CustomerRecord } from './components/customer-record.js';

const ListPage = lazy(() => import('./pages/list.page.js'));
const ProfilePage = lazy(() => import('./pages/profile.page.js'));
const SheetPage = lazy(() => import('./pages/sheet.page.js'));

/**
 * Detail, create and update open in a drawer over the list, without an address of their own. The 360° profile and the
 * sheet are pages in the place of the list.
 */
export const routes: readonly PatternRoute[] = [
  {
    path: '',
    permission: 'PATTERN_CUSTOMER_R_LIST',
    render: ({ child }) => <ListPage child={child} />,
    children: [
      {
        path: ':id/360',
        permission: 'PATTERN_CUSTOMER_R_DETAIL',
        render: ({ params: { id = '' } }) => (
          <CustomerRecord id={id}>
            {(customer, onSaved) => <ProfilePage key={id} customer={customer} onSaved={onSaved} />}
          </CustomerRecord>
        ),
      },
      {
        path: ':id/sheet',
        permission: 'PATTERN_CUSTOMER_R_DETAIL',
        render: ({ params: { id = '' } }) => (
          <CustomerRecord id={id}>
            {(customer, onSaved) => <SheetPage key={id} customer={customer} onSaved={onSaved} />}
          </CustomerRecord>
        ),
      },
    ],
  },
];
\`\`\`

## Quy tắc

- MUST dựng drawer theo một state của màn (\`drawer && <UpdateDrawer … />\`); drawer không có route và không đổi URL. \`onClosed\` chạy khi drawer đã đóng hẳn, màn đặt state về \`null\` để gỡ drawer.
- MUST truyền vào drawer \`id\` của bản ghi (hoặc dữ liệu tối thiểu cho bản ghi con, như danh mục cha); drawer tự tải bằng \`detail(id)\` và hiện tải, lỗi bằng \`SdDataState\` có thử lại. Không dùng object của dòng làm dữ liệu chi tiết.
- MUST chỉ đóng bằng X, Esc, backdrop (E4); không có nút Đóng hay Hủy thường trực.
- MUST vô hiệu các nút ở \`footer\` khi chưa tải được bản ghi, và nói rõ không tìm thấy (404) hay không có quyền (403), không gộp thành một lỗi chung.
- MUST đi qua \`beforeClose\` cho mọi đường đóng khi còn thay đổi (\`useFormDrawer\`). Sau khi lưu thì đóng bằng \`close()\`, không hỏi.
- MUST đặt tác vụ thường dùng ở \`footer\`: nút chính (\`fill\`, có icon) ở ngoài cùng bên phải, nút phụ (\`outline\`) bên trái nó. Mở màn khác (Hồ sơ 360°) cũng là nút, không phải link.
- MUST đặt tác vụ phá hủy ít dùng (Xóa) ở \`headerRight\`, cạnh X: nút chỉ có icon màu đỏ (\`type="text"\`, \`color="error"\`) với \`tooltip\` làm tên, và vẫn hỏi xác nhận (E13).
- MUST chuyển chi tiết sang cập nhật bằng cách thay drawer trong cùng state: mỗi lúc chỉ một drawer.
- MUST chỉ tải lại danh sách khi lưu thành công, sau khi drawer đã đóng; \`SdSideDrawer\` trả focus về phần tử đã mở drawer.
- SHOULD dùng bề rộng 600px cho chi tiết và form thường, 480px cho nội dung ngắn, tối đa 800px (E9).
- SHOULD tách \`detail-drawer\`, \`create-drawer\`, \`update-drawer\`; dùng chung \`-form\`/\`-view\`, không gộp ba chế độ vào một drawer.

## Lỗi hay gặp

- Đặt drawer làm route con (\`create\`, \`:id/update\`): mỗi lần mở đổi URL, Back của trình duyệt mở lại form đã đóng, link dẫn thẳng vào form mất ngữ cảnh danh sách.
- Giữ drawer luôn trên màn rồi đổi \`open\`: form còn giá trị của lần mở trước. Dựng lại mỗi lần mở.
- Gỡ drawer ngay trong \`onOpenChange\`: drawer biến mất không có hiệu ứng và không trả focus. Chờ \`onClosed\`.
- Mở chồng drawer cập nhật lên drawer chi tiết: hai lớp backdrop, Esc chỉ đóng một lớp.
- Tải lại danh sách mỗi lần đóng drawer: mất vị trí cuộn và lựa chọn dù không có gì thay đổi.
`,"docs/flow.md":`# Flow

Quy trình nhiều bước: \`SdPage\` hẹp + \`SdStepper\` trong thân + nút bước ở \`footerLeft\` / \`footerRight\`. Route mẫu: \`/pattern/import\` (bốn bước ngang: nguồn, ánh xạ, xem trước & xung đột, xác nhận), \`/pattern/partner/create\` (bước dọc, rẽ nhánh theo loại, kiểm tra trùng mã, lưu nháp).

## Khi nào dùng / khi nào không

- Dùng khi bước sau phụ thuộc kết quả bước trước (ánh xạ cột rồi mới xem trước), hoặc khi dữ liệu nhiều đến mức chia bước giúp người dùng.
- Các nhóm độc lập, nhập theo thứ tự nào cũng được: dùng [form](form.md) với mục lục.

## Code mẫu

Bước ngang, mỗi bước có cổng (\`stepControl\`) chỉ mở khi bước đã qua kiểm tra; bước cuối mới ghi dữ liệu:

<!-- @source features/import/pages/flow.page.tsx -->
\`\`\`tsx
import { useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdInform } from '@sdcorejs/react/components/inform';
import { SdSection, SdSectionItem } from '@sdcorejs/react/components/section';
import { SdSegmentedComponent } from '@sdcorejs/react/forms/segmented';
import { SdStep, SdStepper } from '@sdcorejs/react/components/stepper';
import { SdHref } from '@sdcorejs/react/directives';
import { useSdForm } from '@sdcorejs/react/forms/models';
import { SdTextarea } from '@sdcorejs/react/forms/textarea';
import { useSdConfirm } from '@sdcorejs/react/services/confirm';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPage } from '@sdcorejs/react/modules/layout';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import { focusFirstInvalid } from '../../../utils/focus-first-invalid.js';
import { MappingForm } from '../components/mapping-form.js';
import { PreviewView } from '../components/preview-view.js';
import {
  guessMapping,
  IMPORT_FIELDS,
  IMPORT_SAMPLE,
  parseCsv,
  type ImportCommitRes,
  type ImportDuplicatePolicy,
  type ImportMapping,
  type ImportPreviewRowDto,
} from '../services/import.model.js';
import { ImportService, type ImportRowReq } from '../services/import.service.js';

const DUPLICATES: { value: ImportDuplicatePolicy; label: string }[] = [
  { value: 'skip', label: 'Bỏ qua dòng trùng' },
  { value: 'overwrite', label: 'Ghi đè sản phẩm đã có' },
];

const NO_MAPPING: ImportMapping = { code: null, name: null, unit: null, price: null };

/**
 * Steps from left to right: a page with the buttons of the steps in its footer. Four steps keep their values on
 * the way back. Each one checks its own values before the next opens, and only the last one writes.
 */
export default function FlowPage() {
  const imports = useApiService(ImportService);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const { href } = usePatternRouter();
  const host = useRef<HTMLDivElement>(null);
  /** Lets the field of the source show its error before the user typed anything. */
  const sourceForm = useSdForm();
  const [step, setStep] = useState(0);
  /** How many steps passed their check. A click on a heading cannot jump over the others. */
  const [passed, setPassed] = useState(0);
  const [showErrors, setShowErrors] = useState(false);
  const [source, setSource] = useState('');
  const [mapping, setMapping] = useState(NO_MAPPING);
  const [preview, setPreview] = useState<readonly ImportPreviewRowDto[]>([]);
  const [duplicates, setDuplicates] = useState<ImportDuplicatePolicy>('skip');
  const [checking, setChecking] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [result, setResult] = useState<ImportCommitRes | null>(null);
  const { columns, rows } = useMemo(() => parseCsv(source), [source]);

  const count = (kind: ImportPreviewRowDto['result']) => preview.filter((row) => row.result === kind).length;
  const added = count('new');
  const repeated = count('duplicate');
  const invalid = count('invalid');
  const gate = (index: number) => ({ invalid: index >= passed });

  /** Another source has to pass all steps again. */
  function editSource(value: string) {
    setSource(value);
    setPassed(0);
  }

  /** Other columns make another preview. */
  function editMapping(value: ImportMapping) {
    setMapping(value);
    setPassed((old) => Math.min(old, 1));
  }

  const mappedRows = (): ImportRowReq[] => {
    const cell = (row: Readonly<Record<string, string>>, column: string | null, none = '') =>
      column ? (row[column] ?? '') : none;
    return rows.map((row) => ({
      code: cell(row, mapping.code),
      name: cell(row, mapping.name),
      unit: cell(row, mapping.unit),
      price: cell(row, mapping.price, '0'),
    }));
  };

  /** The errors of this step have to be on the screen before the first one gets the focus. */
  function refuse() {
    flushSync(() => {
      sourceForm.markAllAsTouched();
      setShowErrors(true);
    });
    focusFirstInvalid(host.current);
  }

  async function check(): Promise<boolean> {
    setChecking(true);
    try {
      setPreview((await imports.preview(mappedRows())).rows);
      return true;
    } catch (error) {
      notify.error(apiErrorMessage(error, 'Không kiểm tra được dữ liệu. Thử lại.'));
      return false;
    } finally {
      setChecking(false);
    }
  }

  async function next() {
    if (step === 0) {
      if (!rows.length) return refuse();
      // The source did not change since the last time: what the user chose for its columns stays.
      if (passed === 0) setMapping(guessMapping(columns));
    }
    if (step === 1) {
      if (IMPORT_FIELDS.some(({ field, required }) => required && !mapping[field])) return refuse();
      if (!(await check())) return;
    }
    setShowErrors(false);
    setPassed((old) => Math.max(old, step + 1));
    setStep(step + 1);
  }

  async function commit() {
    const overwritten = duplicates === 'overwrite' ? repeated : 0;
    try {
      await confirm.confirm(
        \`Thêm \${added} sản phẩm\${overwritten ? \`, ghi đè \${overwritten} sản phẩm\` : ''}?\`,
        { title: 'Nhập dữ liệu', yesTitle: 'Nhập dữ liệu', noTitle: 'Không' },
      );
    } catch {
      return;
    }
    setCommitting(true);
    try {
      setResult(await imports.commit(mappedRows(), duplicates));
    } catch (error) {
      notify.error(apiErrorMessage(error, 'Không nhập được dữ liệu. Thử lại.'));
    } finally {
      setCommitting(false);
    }
  }

  return (
    <SdPage
      title="Nhập dữ liệu sản phẩm"
      description="Nhập danh mục sản phẩm từ tệp CSV."
      backLink={href([])}
      width="medium"
      footerLeft={
        <SdButton
          title="Quay lại"
          type="outline"
          autoId="import-previous"
          disabled={step === 0 || checking || committing || !!result}
          onClick={() => setStep(step - 1)}
        />
      }
      footerRight={
        step < 3 ? (
          <SdButton
            title="Tiếp tục"
            type="fill"
            color="primary"
            autoId="import-next"
            loading={checking}
            onClick={() => void next()}
          />
        ) : (
          !result && (
            <SdButton
              title="Nhập dữ liệu"
              type="fill"
              color="primary"
              autoId="import-commit"
              loading={committing}
              onClick={() => void commit()}
            />
          )
        )
      }
    >
      <div ref={host}>
        <SdStepper linear selectedIndex={step} onSelectedIndexChange={setStep} autoId="import-steps">
          <SdStep label="Nguồn dữ liệu" stepControl={gate(0)} editable={!result}>
            <div className="sd-pattern-stack">
              <SdInform type="tip" description="Dán nội dung CSV có dòng tiêu đề, hoặc dùng dữ liệu mẫu." />
              <SdTextarea
                form={sourceForm}
                name="source"
                label="Nội dung CSV"
                autoId="import-source"
                model={source}
                onModelChange={(value) => editSource(value ?? '')}
                inlineError={
                  showErrors && !rows.length ? 'Cần ít nhất một dòng dữ liệu dưới dòng tiêu đề.' : undefined
                }
                maxlength={20_000}
                required
              />
              <div>
                <SdButton
                  title="Dùng dữ liệu mẫu"
                  type="text"
                  prefixIcon="description"
                  autoId="import-sample"
                  onClick={() => editSource(IMPORT_SAMPLE)}
                />
              </div>
            </div>
          </SdStep>
          <SdStep label="Nhận diện & ánh xạ" stepControl={gate(1)} editable={!result}>
            <div className="sd-pattern-stack">
              <div className="sd-pattern-note">{\`Đọc được \${rows.length} dòng, \${columns.length} cột.\`}</div>
              <MappingForm
                columns={columns}
                mapping={mapping}
                onMappingChange={editMapping}
                showErrors={showErrors}
              />
            </div>
          </SdStep>
          <SdStep label="Xem trước & xung đột" stepControl={gate(2)} editable={!result}>
            <div className="sd-pattern-stack">
              <div>{\`\${added} dòng mới · \${repeated} dòng trùng mã · \${invalid} dòng lỗi (bỏ qua)\`}</div>
              <PreviewView rows={preview} />
              {repeated > 0 && (
                <SdSegmentedComponent
                  ariaLabel="Xử lý dòng trùng"
                  autoId="import-duplicates"
                  items={DUPLICATES}
                  model={duplicates}
                  onSdChange={(value) => setDuplicates(value === 'overwrite' ? 'overwrite' : 'skip')}
                />
              )}
            </div>
          </SdStep>
          <SdStep label="Xác nhận">
            <div className="sd-pattern-stack">
              {result ? (
                <>
                  <SdInform
                    success
                    live
                    title="Đã nhập dữ liệu"
                    description={\`\${result.created} sản phẩm mới, \${result.updated} cập nhật, \${result.skipped} bỏ qua.\`}
                  />
                  <div>
                    <SdHref className="sd-pattern-link" url={href(['product'])}>
                      Xem danh sách sản phẩm
                    </SdHref>
                  </div>
                </>
              ) : (
                <SdSection title="Tóm tắt">
                  <SdSectionItem label="Thêm mới">{added}</SdSectionItem>
                  <SdSectionItem label="Trùng mã">
                    {\`\${repeated} (\${duplicates === 'overwrite' ? 'ghi đè' : 'bỏ qua'})\`}
                  </SdSectionItem>
                  <SdSectionItem label="Lỗi, bỏ qua">{invalid}</SdSectionItem>
                </SdSection>
              )}
            </div>
          </SdStep>
        </SdStepper>
      </div>
    </SdPage>
  );
}
\`\`\`

Bước dọc, rẽ nhánh theo loại đối tác, kiểm tra trùng mã khi rời bước đầu:

<!-- @source features/partner/pages/create.page.tsx -->
\`\`\`tsx
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdInform } from '@sdcorejs/react/components/inform';
import { SdSection, SdSectionItem } from '@sdcorejs/react/components/section';
import { SdSegmentedComponent } from '@sdcorejs/react/forms/segmented';
import { SdStep, SdStepper } from '@sdcorejs/react/components/stepper';
import { SdInput } from '@sdcorejs/react/forms/input';
import { useSdForm } from '@sdcorejs/react/forms/models';
import { useSdFormat } from '@sdcorejs/react/pipes';
import { useSdConfirm } from '@sdcorejs/react/services/confirm';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPage } from '@sdcorejs/react/modules/layout';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { apiErrorMessage, apiFieldErrors } from '../../../utils/api-error.js';
import { focusFirstInvalid } from '../../../utils/focus-first-invalid.js';
import { removePartnerDraft, usePartnerDraft } from '../components/use-partner-draft.js';
import { PARTNER_TYPE_OPTIONS, type PartnerSaveReq } from '../services/partner.model.js';
import { PartnerService } from '../services/partner.service.js';

/** What the API gets: a clean code, and a representative only for a company. */
const saveReqOf = (value: PartnerSaveReq): PartnerSaveReq => ({
  ...value,
  code: value.code.trim().toUpperCase(),
  representative: value.type === 'business' ? (value.representative ?? '') : null,
});

/** A step without one of its values. The fields of a step that is not open yet cannot say it themselves. */
const lacks = ({ code, type, name, identity, representative, email, phone }: PartnerSaveReq) => [
  !code,
  !name || !identity || (type === 'business' && !representative),
  !email || !phone,
];

/**
 * Steps from top to bottom: a narrow page with the buttons of the steps in its footer. The second step depends on the
 * kind of partner. The API checks the code before the first step is left. Every change is kept as a draft.
 */
export default function CreatePage() {
  const partners = useApiService(PartnerService);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const { datetime } = useSdFormat();
  const { value, patch, step, setStep, restoredAt, discard } = usePartnerDraft();
  const host = useRef<HTMLDivElement>(null);
  /** Another round draws the steps again, without the errors of the fields before. */
  const [round, setRound] = useState(0);
  const [codeError, setCodeError] = useState<string>();
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);

  // One form for each step: a step with an error does not let the user go on.
  const kind = useSdForm();
  const identity = useSdForm();
  const contact = useSdForm();
  const forms = [kind, identity, contact];
  const missing = lacks(value);
  const controls = forms.map((form, index) => ({
    get invalid() {
      return !!missing[index] || form.invalid;
    },
  }));
  const business = value.type === 'business';
  const summary = saveReqOf(value);

  async function codeAvailable(): Promise<boolean> {
    setChecking(true);
    try {
      const { available } = await partners.checkCode(summary.code);
      if (!available) refuseCode(\`Mã \${summary.code} đã được dùng.\`);
      return available;
    } catch (error) {
      notify.error(apiErrorMessage(error, 'Không kiểm tra được mã. Thử lại.'));
      return false;
    } finally {
      setChecking(false);
    }
  }

  function refuseCode(message: string) {
    flushSync(() => {
      setCodeError(message);
      setStep(0);
    });
    focusFirstInvalid(host.current);
  }

  async function next() {
    if (controls[step]?.invalid) {
      flushSync(() => forms[step]?.markAllAsTouched());
      focusFirstInvalid(host.current);
      return;
    }
    if (step === 0 && !(await codeAvailable())) return;
    setStep(step + 1);
  }

  async function save() {
    if (saving) return;
    setSaving(true);
    try {
      const partner = await partners.create(summary);
      removePartnerDraft();
      notify.success(\`Đã tạo đối tác \${partner.code}.\`);
      go(href([]));
    } catch (error) {
      const { code } = apiFieldErrors(error);
      // Somebody took the code meanwhile: back to its step, with the values of the other steps.
      if (code) refuseCode(code);
      else
        notify.error(apiErrorMessage(error, 'Không tạo được đối tác. Dữ liệu vẫn được giữ trong bản nháp.'));
    } finally {
      setSaving(false);
    }
  }

  async function startAgain() {
    try {
      await confirm.confirm('Xóa bản nháp và nhập lại từ đầu?', {
        title: 'Bỏ nháp',
        yesTitle: 'Bỏ nháp',
        noTitle: 'Giữ lại',
        yesButtonColor: 'warning',
      });
    } catch {
      return;
    }
    setCodeError(undefined);
    setRound((old) => old + 1);
    discard();
  }

  return (
    <SdPage
      title="Tạo đối tác"
      description="Đối tác cá nhân hoặc doanh nghiệp."
      backLink={href([])}
      width="narrow"
      footerLeft={
        <SdButton
          title="Quay lại"
          type="outline"
          autoId="partner-previous"
          disabled={step === 0 || saving}
          onClick={() => setStep(step - 1)}
        />
      }
      footerRight={
        step < 3 ? (
          <SdButton
            title="Tiếp tục"
            type="fill"
            color="primary"
            autoId="partner-next"
            loading={checking}
            onClick={() => void next()}
          />
        ) : (
          <SdButton
            title="Tạo đối tác"
            type="fill"
            color="primary"
            autoId="partner-save"
            loading={saving}
            onClick={() => void save()}
          />
        )
      }
    >
      <div ref={host} className="sd-pattern-stack">
        {restoredAt && (
          <SdInform
            color="info"
            autoId="partner-draft"
            description={\`Đã khôi phục bản nháp lưu lúc \${datetime(restoredAt)}.\`}
            actionLabel="Bỏ nháp"
            onAction={() => void startAgain()}
          />
        )}
        <SdStepper
          key={round}
          linear
          orientation="vertical"
          autoId="partner-steps"
          selectedIndex={step}
          onSelectedIndexChange={setStep}
        >
          <SdStep label="Loại và mã đối tác" stepControl={controls[0]}>
            <div className="sd-pattern-fields" data-flush="">
              <div>
                <SdSegmentedComponent
                  ariaLabel="Loại đối tác"
                  autoId="partner-type"
                  items={PARTNER_TYPE_OPTIONS}
                  model={value.type}
                  onSdChange={(type) => patch({ type: type === 'business' ? 'business' : 'individual' })}
                />
              </div>
              <SdInput
                form={kind}
                name="code"
                label="Mã đối tác"
                autoId="partner-code"
                model={value.code}
                onModelChange={(code) => {
                  setCodeError(undefined);
                  patch({ code: code ?? '' });
                }}
                inlineError={codeError}
                maxlength={20}
                required
              />
            </div>
          </SdStep>
          <SdStep label={business ? 'Thông tin doanh nghiệp' : 'Thông tin cá nhân'} stepControl={controls[1]}>
            <div className="sd-pattern-fields" data-flush="">
              <SdInput
                form={identity}
                name="name"
                label={business ? 'Tên doanh nghiệp' : 'Họ và tên'}
                autoId="partner-name"
                model={value.name}
                onModelChange={(name) => patch({ name: name ?? '' })}
                required
              />
              <SdInput
                form={identity}
                name="identity"
                label={business ? 'Mã số thuế' : 'Số CCCD'}
                autoId="partner-identity"
                model={value.identity}
                onModelChange={(number) => patch({ identity: number ?? '' })}
                maxlength={business ? 14 : 12}
                required
              />
              {business && (
                <SdInput
                  form={identity}
                  name="representative"
                  label="Người đại diện"
                  autoId="partner-representative"
                  model={value.representative}
                  onModelChange={(representative) => patch({ representative: representative ?? '' })}
                  required
                />
              )}
            </div>
          </SdStep>
          <SdStep label="Liên hệ" stepControl={controls[2]}>
            <div className="sd-pattern-fields" data-flush="">
              <SdInput
                form={contact}
                name="email"
                label="Email"
                autoId="partner-email"
                model={value.email}
                onModelChange={(email) => patch({ email: email ?? '' })}
                pattern="EMAIL"
                required
              />
              <SdInput
                form={contact}
                name="phone"
                label="Điện thoại"
                autoId="partner-phone"
                model={value.phone}
                onModelChange={(phone) => patch({ phone: phone ?? '' })}
                maxlength={15}
                required
              />
              <SdInput
                form={contact}
                name="address"
                label="Địa chỉ"
                autoId="partner-address"
                model={value.address}
                onModelChange={(address) => patch({ address: address ?? '' })}
                maxlength={200}
              />
            </div>
          </SdStep>
          <SdStep label="Xác nhận">
            <SdSection title="Kiểm tra lại">
              <SdSectionItem label="Mã đối tác">{summary.code}</SdSectionItem>
              <SdSectionItem label="Loại">{business ? 'Doanh nghiệp' : 'Cá nhân'}</SdSectionItem>
              <SdSectionItem label="Tên">{summary.name}</SdSectionItem>
              <SdSectionItem label={business ? 'Mã số thuế' : 'Số CCCD'}>{summary.identity}</SdSectionItem>
              {business && <SdSectionItem label="Người đại diện">{summary.representative}</SdSectionItem>}
              <SdSectionItem label="Email">{summary.email}</SdSectionItem>
              <SdSectionItem label="Điện thoại">{summary.phone}</SdSectionItem>
            </SdSection>
          </SdStep>
        </SdStepper>
      </div>
    </SdPage>
  );
}
\`\`\`

Mọi thay đổi được giữ làm nháp trong tab trình duyệt:

<!-- @source features/partner/components/use-partner-draft.ts -->
\`\`\`ts
import { useEffect, useState } from 'react';
import { readSessionValue, writeSessionValue } from '../../../core/session-state.js';
import type { PartnerSaveReq } from '../services/partner.model.js';

const DRAFT_KEY = 'sd-pattern.partner.draft';

/** What the steps start from. */
interface Start {
  readonly value: PartnerSaveReq;
  readonly step: number;
}

interface PartnerDraft extends Start {
  readonly savedAt: string;
}

const EMPTY: Start = {
  value: {
    code: '',
    type: 'individual',
    name: '',
    identity: '',
    representative: null,
    email: '',
    phone: '',
    address: '',
  },
  step: 0,
};

/** Forgets the draft of this tab. */
export const removePartnerDraft = () => writeSessionValue(DRAFT_KEY, undefined);

/**
 * The values and the step, kept in this browser tab: they are still there after the page is loaded again. Without a
 * storage the steps work the same, only without that.
 */
export function usePartnerDraft() {
  const [draft, setDraft] = useState(() => readSessionValue<PartnerDraft | null>(DRAFT_KEY, null));
  const start: Start = draft ?? EMPTY;
  const [value, setValue] = useState(start.value);
  const [step, setStep] = useState(start.step);
  useEffect(() => {
    if (value === start.value && step === start.step) return;
    writeSessionValue(DRAFT_KEY, { value, step, savedAt: new Date().toISOString() } satisfies PartnerDraft);
  }, [value, step, start]);
  return {
    value,
    patch: (change: Partial<PartnerSaveReq>) => setValue((old) => ({ ...old, ...change })),
    step,
    setStep,
    /** When the draft these values came from was kept. Null without one. */
    restoredAt: draft?.savedAt ?? null,
    /** Starts again without a draft. */
    discard() {
      removePartnerDraft();
      setDraft(null);
      setValue(EMPTY.value);
      setStep(EMPTY.step);
    },
  };
}
\`\`\`

## Quy tắc

- MUST dùng \`SdPage\` với \`backLink\` và \`width="narrow"\`, riêng bước ngang từ bốn bước trở lên dùng \`width="medium"\` để tên bước cuối không bị cắt; nút bước (Quay lại, Tiếp tục, nút hoàn tất) ở footer, không ở header (E3).
- MUST giữ dữ liệu ở component của trang, không ở từng bước: quay lại bước trước hoặc chuyển bước vẫn còn (E8). Đổi dữ liệu nguồn hay ánh xạ thì các bước sau phải kiểm tra lại.
- MUST kiểm tra bước hiện tại trước khi sang bước sau (validation của form bước, kiểm tra với API như trùng mã); dùng \`linear\` + \`stepControl\` để người dùng không vượt bước bằng tiêu đề.
- MUST đưa focus về field lỗi đầu tiên khi bước chưa qua kiểm tra.
- MUST chỉ ghi dữ liệu ở bước cuối; việc ghi hàng loạt phải hỏi xác nhận. Trước đó chỉ đọc hoặc kiểm tra.
- SHOULD lưu nháp vào storage của tab khi quy trình dài; tải lại trang thì khôi phục và báo rõ, kèm cách bỏ nháp.
- SHOULD hiện tóm tắt ở bước Xác nhận để người dùng kiểm tra lại trước khi ghi.

## Lỗi hay gặp

- Mỗi bước là một route riêng: dữ liệu mất khi tải lại hoặc quay lại.
- Bấm tiêu đề bước sau để bỏ qua kiểm tra: dữ liệu lỗi tới bước ghi.
- Chỉ dựa vào lỗi của field để mở cổng: bước chưa từng mở thì chưa có field nào báo lỗi. Tính cổng từ giá trị.
- Rẽ nhánh bằng cách ẩn field bằng CSS: field ẩn vẫn bắt buộc và chặn bước. Không dựng field đó.
`,"docs/form.md":`# Form

Tạo hoặc cập nhật một bản ghi trong một bước: \`SdPageForm\`. Route mẫu: \`/pattern/product/create\` và \`/pattern/product/:id/update\` (một section), \`/pattern/order/create\` và \`/pattern/order/:id/update\` (dòng hàng nhập trực tiếp, mục lục; thêm \`?lines=table\` để xem cùng bảng dựng bằng \`SdTable\`), \`/pattern/settings\` (một bản ghi, nhiều nhóm, trạng thái lưu ở footer).

## Khi nào dùng / khi nào không

- Dùng khi form cần cả trang: nhiều nhóm, bảng dòng chi tiết, hoặc người dùng cần tập trung.
- Form ngắn sửa ngay trên danh sách: dùng drawer ([drawer](drawer.md)).
- Nhiều bước có điều kiện chuyển bước: dùng [flow](flow.md).

## Code mẫu

Nhóm field nằm trong component \`-form\` dùng chung cho tạo và cập nhật. Mỗi field nhận giá trị và hàm đổi giá trị, cùng \`form\` + \`name\` để form biết field nào còn lỗi:

<!-- @source features/product/components/general-information-form.tsx -->
\`\`\`tsx
import { SdSection } from '@sdcorejs/react/components/section';
import { SdInput } from '@sdcorejs/react/forms/input';
import { SdInputNumber } from '@sdcorejs/react/forms/input-number';
import type { RecordForm } from '../../../utils/use-record-form.js';
import type { ProductSaveReq } from '../services/product.model.js';
import { ProductStatusSelect } from './product-status-select.js';

export interface GeneralInformationFormProps {
  record: RecordForm<ProductSaveReq>;
  /** The code of a product stays what it was when it was created. */
  editing?: boolean;
}

/** The part "Thông tin chung" of the product form, for create and update. */
export function GeneralInformationForm({ record, editing }: GeneralInformationFormProps) {
  const { form, draft, errors } = record;
  const { value, patch } = draft;
  return (
    <SdSection title="Thông tin chung">
      <div className="sd-pattern-grid">
        <SdInput
          form={form}
          name="code"
          label="Mã sản phẩm"
          autoId="product-code"
          model={value.code}
          onModelChange={(code) => patch({ code: code ?? '' })}
          disabled={editing}
          inlineError={errors['code']}
          maxlength={20}
          required
        />
        <SdInput
          form={form}
          name="name"
          label="Tên sản phẩm"
          autoId="product-name"
          model={value.name}
          onModelChange={(name) => patch({ name: name ?? '' })}
          inlineError={errors['name']}
          maxlength={100}
          required
        />
        <SdInput
          form={form}
          name="unit"
          label="Đơn vị tính"
          autoId="product-unit"
          model={value.unit}
          onModelChange={(unit) => patch({ unit: unit ?? '' })}
          maxlength={20}
        />
        <SdInputNumber
          form={form}
          name="price"
          label="Giá bán (₫)"
          autoId="product-price"
          type="positive"
          precision={0}
          model={value.price}
          onModelChange={(price) => patch({ price })}
          inlineError={errors['price']}
          required
        />
        <ProductStatusSelect form={form} model={value.status} onModelChange={(status) => patch({ status })} />
      </div>
    </SdSection>
  );
}
\`\`\`

Trang tạo: Hủy · Tạo sản phẩm ở \`headerRight\`, lưu lỗi thì focus field lỗi đầu tiên và gắn lỗi của API vào field, lưu xong sang chi tiết bằng \`replace\`:

<!-- @source features/product/pages/create.page.tsx -->
\`\`\`tsx
import { SdButton } from '@sdcorejs/react/components/button';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPageForm } from '@sdcorejs/react/modules/layout';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { GeneralInformationForm } from '../components/general-information-form.js';
import type { ProductSaveReq } from '../services/product.model.js';
import { ProductService } from '../services/product.service.js';

const EMPTY: ProductSaveReq = { code: '', name: '', unit: 'Cái', price: 0, status: 'active' };

export default function CreatePage() {
  const products = useApiService(ProductService);
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const list = href(['product']);
  const record = useRecordForm({
    id: 'product-create',
    initial: EMPTY,
    save: (value) => products.create(value),
    onSaved(product) {
      notify.success(\`Đã tạo sản phẩm \${product.code}.\`);
      // Back on the page of the product leads to the list, not to the form again.
      go(href(['product', product.id, 'detail']), { replace: true });
    },
  });
  const { host, saving, submit } = record;
  return (
    <SdPageForm
      title="Tạo mới sản phẩm"
      backLink={list}
      headerRight={
        <div className="sd-pattern-actions">
          <SdButton title="Hủy" type="outline" autoId="product-cancel" onClick={() => go(list)} />
          <SdButton
            title="Tạo sản phẩm"
            prefixIcon="save"
            type="fill"
            color="primary"
            autoId="product-save"
            loading={saving}
            onClick={() => void submit()}
          />
        </div>
      }
    >
      <div ref={host} className="sd-pattern-stack">
        <GeneralInformationForm record={record} />
      </div>
    </SdPageForm>
  );
}
\`\`\`

Trang cập nhật: mã bị khóa, thay đổi tính theo giá trị:

<!-- @source features/product/pages/update.page.tsx -->
\`\`\`tsx
import { SdButton } from '@sdcorejs/react/components/button';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPageForm } from '@sdcorejs/react/modules/layout';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { GeneralInformationForm } from '../components/general-information-form.js';
import type { ProductDto, ProductSaveReq } from '../services/product.model.js';
import { ProductService } from '../services/product.service.js';

const saveReq = ({ code, name, unit, price, status }: ProductDto): ProductSaveReq => ({
  code,
  name,
  unit,
  price,
  status,
});

export default function UpdatePage({ product }: { product: ProductDto }) {
  const products = useApiService(ProductService);
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const detail = href(['product', product.id, 'detail']);
  const record = useRecordForm({
    id: 'product-update',
    initial: () => saveReq(product),
    save: (value) => products.update(product.id, value),
    onSaved() {
      notify.success('Đã cập nhật sản phẩm.');
      go(detail, { replace: true });
    },
  });
  const { host, saving, submit } = record;
  return (
    <SdPageForm
      title={'Cập nhật sản phẩm #' + product.code}
      backLink={detail}
      headerRight={
        <div className="sd-pattern-actions">
          <SdButton title="Hủy" type="outline" autoId="product-cancel" onClick={() => go(detail)} />
          <SdButton
            title="Lưu"
            prefixIcon="save"
            type="fill"
            color="primary"
            autoId="product-save"
            loading={saving}
            onClick={() => void submit()}
          />
        </div>
      }
    >
      <div ref={host} className="sd-pattern-stack">
        <GeneralInformationForm record={record} editing />
      </div>
    </SdPageForm>
  );
}
\`\`\`

Dòng hàng nhập trực tiếp: các dòng, thành tiền, tổng và việc điền đơn giá khi chọn sản phẩm nằm trong một hook dùng chung cho hai cách dựng bảng bên dưới:

<!-- @source features/order/components/use-order-lines.ts -->
\`\`\`ts
import { useApiService } from '../../../core/pattern-runtime.js';
import type { RecordForm } from '../../../utils/use-record-form.js';
import { ProductService } from '../../product/services/product.service.js';
import type { OrderLineDto } from '../services/order.model.js';
import type { OrderFormValue } from './order-form.js';

/** A line while the user edits it. \`key\` stays with the line when others are removed. */
export interface OrderLineValue {
  readonly key: string;
  readonly productId: string | null;
  readonly quantity: number | null;
  readonly unitPrice: number | null;
}

let made = 0;
const newKey = () => 'line-' + ++made;
export const emptyLine = (): OrderLineValue => ({
  key: newKey(),
  productId: null,
  quantity: 1,
  unitPrice: 0,
});
export const lineOf = (line: OrderLineDto): OrderLineValue => ({ ...line, key: newKey() });

export const lineAmount = ({ quantity, unitPrice }: OrderLineValue) => (quantity ?? 0) * (unitPrice ?? 0);

/** The lines of an order: adding, removing and changing them. \`LinesForm\` and \`LinesTableForm\` only draw them. */
export function useOrderLines({ draft, clearErrors }: RecordForm<OrderFormValue>) {
  const products = useApiService(ProductService);
  const { value, patch } = draft;
  const { lines } = value;
  const change = (
    key: string,
    fields: Partial<OrderLineValue> | ((line: OrderLineValue) => Partial<OrderLineValue>),
  ) =>
    patch((old) => ({
      lines: old.lines.map((line) =>
        line.key === key ? { ...line, ...(typeof fields === 'function' ? fields(line) : fields) } : line,
      ),
    }));
  return {
    lines,
    total: lines.reduce((sum, line) => sum + lineAmount(line), 0),
    change,
    add: () => patch((old) => ({ lines: [...old.lines, emptyLine()] })),
    remove(key: string) {
      // The API names a line by its place. The places move now.
      clearErrors();
      patch((old) => ({ lines: old.lines.filter((line) => line.key !== key) }));
    },
    /** Choosing a product fills in its price of today. */
    async pick(key: string, productId: string | null) {
      change(key, { productId });
      if (!productId) return;
      try {
        const { price } = await products.cachedDetail(productId);
        // The user may have chosen another product meanwhile.
        change(key, (line) => (line.productId === productId ? { unitPrice: price } : {}));
      } catch {
        // The price stays as it is. The user can type it.
      }
    },
  };
}
\`\`\`

Bảng dựng bằng \`<table>\`: field trong ô dùng \`size="sm"\` và \`hideInlineError\`, mọi ô căn giữa theo chiều dọc, lỗi là icon kèm tooltip trên đúng ô nên dòng không cao thêm:

<!-- @source features/order/components/lines-form.tsx -->
\`\`\`tsx
import { SdButton } from '@sdcorejs/react/components/button';
import { SdSection } from '@sdcorejs/react/components/section';
import { useSdFormat } from '@sdcorejs/react/pipes';
import type { RecordForm } from '../../../utils/use-record-form.js';
import { LineNumber, LineProduct, Star } from './line-fields.js';
import type { OrderFormValue } from './order-form.js';
import { lineAmount, useOrderLines } from './use-order-lines.js';

/**
 * The lines of an order in a plain \`<table>\`, edited in place. Choosing a product fills in the price; the amount and the
 * total follow. \`LinesTableForm\` draws the same lines with \`SdTable\`.
 */
export function LinesForm({ record }: { record: RecordForm<OrderFormValue> }) {
  const lines = useOrderLines(record);
  const { number } = useSdFormat();
  return (
    <SdSection
      title="Dòng hàng"
      headerRight={
        <SdButton
          title="Thêm dòng"
          prefixIcon="add"
          type="text"
          autoId="order-line-add"
          onClick={lines.add}
        />
      }
    >
      <div className="sd-pattern-lines">
        <table>
          <colgroup>
            <col />
            <col className="sd-pattern-lines__quantity" />
            <col className="sd-pattern-lines__money" />
            <col className="sd-pattern-lines__money" />
            <col className="sd-pattern-lines__action" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">
                Sản phẩm <Star />
              </th>
              <th scope="col" data-number="">
                Số lượng <Star />
              </th>
              <th scope="col" data-number="">
                Đơn giá (₫) <Star />
              </th>
              <th scope="col" data-number="">
                Thành tiền (₫)
              </th>
              <th scope="col">
                <span className="sd-pattern-hidden">Xóa dòng</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.lines.map((line, index) => {
              const field = { record, actions: lines, line, index };
              return (
                <tr key={line.key} data-line={index}>
                  <td>
                    <LineProduct {...field} />
                  </td>
                  <td>
                    <LineNumber {...field} field="quantity" />
                  </td>
                  <td>
                    <LineNumber {...field} field="unitPrice" />
                  </td>
                  <td data-number="" data-autoid={\`order-line-\${index}-amount\`}>
                    {number(lineAmount(line), 0)}
                  </td>
                  <td>
                    <SdButton
                      prefixIcon="delete"
                      type="text"
                      color="error"
                      size="sm"
                      tooltip="Xóa dòng"
                      autoId={\`order-line-\${index}-remove\`}
                      disabled={lines.lines.length === 1}
                      onClick={() => lines.remove(line.key)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={3} data-number="">
                Tổng tiền (₫)
              </th>
              <td data-number="" data-autoid="order-total">
                <strong>{number(lines.total, 0)}</strong>
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </SdSection>
  );
}
\`\`\`

Cùng dòng hàng dựng bằng \`SdTable\` (\`/pattern/order/create?lines=table\`): nút thêm dòng ở header cột thao tác (\`command.header\`), xóa dòng là command của bảng, số dòng và tổng tiền dưới bảng:

<!-- @source features/order/components/lines-table-form.tsx -->
\`\`\`tsx
import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdSection } from '@sdcorejs/react/components/section';
import { SdTable, type SdTableOption, type SdTableRef } from '@sdcorejs/react/components/table';
import { useSdFormat } from '@sdcorejs/react/pipes';
import type { RecordForm } from '../../../utils/use-record-form.js';
import { LineNumber, LineProduct, Star, type LineFieldProps } from './line-fields.js';
import type { OrderFormValue } from './order-form.js';
import { lineAmount, useOrderLines, type OrderLineValue } from './use-order-lines.js';

/** A row only says which line it is. Its cells read the rest. */
interface Row extends Pick<OrderLineValue, 'key'> {
  productId?: string;
  quantity?: number;
  unitPrice?: number;
  amount?: number;
}
type Actions = ReturnType<typeof useOrderLines>;

/**
 * The table keeps its option for as long as the form is open. Its cells read the lines from here, so typing in one field
 * does not read the table again.
 */
const LinesContext = createContext<{ record: RecordForm<OrderFormValue>; actions: Actions } | null>(null);

function Cell({ id, children }: { id: string; children: (field: LineFieldProps) => ReactNode }) {
  const context = useContext(LinesContext);
  const index = context?.actions.lines.findIndex(({ key }) => key === id) ?? -1;
  const line = context?.actions.lines[index];
  return context && line ? children({ ...context, line, index }) : null;
}
function Amount({ line, index }: LineFieldProps) {
  const { number } = useSdFormat();
  return <strong data-autoid={\`order-line-\${index}-amount\`}>{number(lineAmount(line), 0)}</strong>;
}
function Add() {
  const context = useContext(LinesContext);
  return (
    <SdButton
      tooltip="Thêm dòng"
      prefixIcon="add"
      size="sm"
      type="light"
      color="primary"
      autoId="order-line-add"
      onClick={() => context?.actions.add()}
    />
  );
}
const required = (title: string) => ({
  title,
  templateRef: () => (
    <>
      {title} <Star />
    </>
  ),
});

/**
 * The lines of an order in an \`SdTable\`: local, without pages and without filters. The button that adds a line is in the
 * header of the last column, above the buttons that remove one.
 */
export function LinesTableForm({ record }: { record: RecordForm<OrderFormValue> }) {
  const actions = useOrderLines(record);
  const { number } = useSdFormat();
  const table = useRef<SdTableRef<Row>>(null);
  const { lines } = actions;
  const keys = lines.map(({ key }) => key).join();
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  });
  const drawn = useRef(keys);
  useEffect(() => {
    if (drawn.current === keys) return;
    drawn.current = keys;
    table.current?.reload();
  }, [keys]);

  const option = useMemo<SdTableOption<Row>>(
    () => ({
      type: 'local',
      items: () => latest.current.lines.map(({ key }) => ({ key })),
      rowKey: 'key',
      filter: { disabled: true },
      paginate: { hidden: true, pageSize: 200 },
      reload: { visible: false },
      config: { visible: false },
      columns: [
        {
          field: 'productId',
          title: required('Sản phẩm'),
          type: 'string',
          minWidth: '180px',
          cell: {
            templateRef: ({ item }) => <Cell id={item.key}>{(field) => <LineProduct {...field} />}</Cell>,
          },
        },
        {
          field: 'quantity',
          title: required('Số lượng'),
          type: 'number',
          width: '96px',
          cell: {
            templateRef: ({ item }) => (
              <Cell id={item.key}>{(field) => <LineNumber {...field} field="quantity" />}</Cell>
            ),
          },
        },
        {
          field: 'unitPrice',
          title: required('Đơn giá (₫)'),
          type: 'number',
          width: '128px',
          cell: {
            templateRef: ({ item }) => (
              <Cell id={item.key}>{(field) => <LineNumber {...field} field="unitPrice" />}</Cell>
            ),
          },
        },
        {
          field: 'amount',
          title: 'Thành tiền (₫)',
          type: 'number',
          width: '128px',
          cell: { templateRef: ({ item }) => <Cell id={item.key}>{(field) => <Amount {...field} />}</Cell> },
        },
      ],
      command: {
        header: () => <Add />,
        commands: [
          {
            title: 'Xóa dòng',
            icon: 'delete',
            color: 'error',
            disabled: () => latest.current.lines.length === 1,
            click: ({ key }) => latest.current.remove(key),
          },
        ],
      },
    }),
    [],
  );
  const shared = useMemo(() => ({ record, actions }), [record, actions]);
  return (
    <SdSection title="Dòng hàng">
      <LinesContext value={shared}>
        <SdTable ref={table} autoId="order-lines" option={option} />
      </LinesContext>
      <div className="sd-pattern-lines__summary">
        <span>{lines.length + ' dòng hàng'}</span>
        <strong>
          Tổng tiền: <span data-autoid="order-total">{number(actions.total, 0)}</span> ₫
        </strong>
      </div>
    </SdSection>
  );
}
\`\`\`

## Quy tắc

- MUST đặt Hủy (outline) và nút lưu (fill, primary) ở \`headerRight\` của \`SdPageForm\` (E3); không lặp nút lưu ở cuối thân.
- SHOULD cho nút lưu icon \`save\`; trang tạo ghi rõ hành động ("Tạo đơn hàng"), trang cập nhật ghi "Lưu".
- MUST đặt title "Tạo mới <entity>" hoặc "Cập nhật <entity> #<mã>" (E5).
- MUST bảo vệ thay đổi chưa lưu bằng \`useSdUnsavedChanges\` (\`useRecordForm\` đã gọi). Gõ rồi sửa về như cũ không bị hỏi; đóng tab trình duyệt khi còn thay đổi có hộp thoại của trình duyệt.
- MUST kiểm tra khi rời field và khi bấm Lưu (\`form.markAllAsTouched()\`); lưu lỗi thì focus field lỗi đầu tiên (E13).
- MUST gắn lỗi theo field của API vào đúng field (\`inlineError\`), giữ nguyên dữ liệu đã nhập; field đổi giá trị thì bỏ lỗi cũ của nó.
- MUST ghi nhận giá trị vừa lưu (\`draft.saved(value)\`) trước khi điều hướng, sang chi tiết với \`replace: true\` để Back không quay lại form tạo mới.
- MUST giữ giá trị của form ở một chỗ (\`useRecordForm\`); component \`-form\` không có state riêng cho giá trị.
- MUST dùng \`size="sm"\` và \`hideInlineError\` cho field trong ô của bảng dòng, dù bảng là \`<table>\` hay \`SdTable\`; field trong ô không có label nhìn thấy được nên phải có \`aria-label\`, cột bắt buộc có \`*\` màu error sau title.
- MUST đặt \`key\` cho mỗi dòng bằng ID của dòng, không bằng vị trí: xóa dòng giữa không làm giá trị của dòng dưới nhảy lên.
- SHOULD dùng \`toc\` khi form có từ ba nhóm trở lên; mục lục lấy các \`SdSection\` có title, cả section nằm trong component \`-form\` con.
- SHOULD giữ bản ghi một dòng (cài đặt) ở lại trang sau khi lưu: giá trị vừa lưu thành mốc so sánh mới, footer báo trạng thái lưu.

## Lỗi hay gặp

- Coi mọi lần gõ là thay đổi: gõ rồi xóa vẫn bị hỏi khi rời trang. So giá trị hiện tại với giá trị đã lưu.
- Bắt mọi lỗi lưu rồi báo chung "Không thể lưu": lỗi theo field của API mất chỗ hiện.
- Điều hướng sau khi lưu mà chưa ghi nhận giá trị đã lưu: người dùng bị hỏi "Rời trang khi chưa lưu?" ngay sau khi lưu xong.
- Bấm Lưu liên tiếp tạo hai request: chặn bằng cờ trong hàm lưu và trạng thái \`loading\` của nút.
- Đọc \`form.invalid\` khi vẽ để khóa nút Lưu: \`SdForm\` không báo cho component khi field đổi. Để nút luôn bấm được, kiểm tra trong hàm lưu.
- Để field trong ô bảng ở cỡ \`md\` và lỗi hiện dưới field: ô số và select cao khác nhau, dòng có lỗi cao hơn các dòng khác, cột thành tiền và nút xóa lệch dòng.
`,"docs/header-actions.md":`# Header actions

Nút ở header của trang và tác vụ trên dòng, trên thanh chọn nhiều. Mẫu: \`/pattern/product\` (menu Nhập/Xuất + Tạo mới), \`/pattern/order/:id/detail\` (tác vụ theo trạng thái duyệt), \`/pattern/order\` (tác vụ hàng loạt), \`/pattern/category\` (thao tác theo dòng).

## Khi nào dùng / khi nào không

- Header chứa tác vụ của cả trang: tạo mới, nhập, xuất, cập nhật bản ghi, tác vụ trạng thái.
- Tác vụ của một dòng: \`command\` của \`SdTable\`; của nhiều dòng đã chọn: \`selector.actions\`.

## Code mẫu

Nút chính \`type="fill"\` ngoài cùng bên phải của \`headerRight\`; menu là \`SdButton\` có các \`SdButtonItem\` bên trong:

<!-- @source features/product/pages/list.page.tsx -->
\`\`\`tsx
import { useMemo, useRef, type ReactNode } from 'react';
import { SdButton, SdButtonItem } from '@sdcorejs/react/components/button';
import { SdTable, type SdTableOption, type SdTableRef } from '@sdcorejs/react/components/table';
import { SdHref } from '@sdcorejs/react/directives';
import { SdPageList } from '@sdcorejs/react/modules/layout';
import { SdPermission, useSdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { ReloadAfterChanges } from '../../../services/record-changes.js';
import {
  PRODUCT_STATUS_OPTIONS,
  productStatusBadge,
  type ProductDto,
  type ProductStatus,
} from '../services/product.model.js';
import { ProductService } from '../services/product.service.js';

/** \`child\` is the page of a product, or the one that creates it. */
export default function ListPage({ child }: { child: ReactNode }) {
  const products = useApiService(ProductService);
  const { hasPermission } = useSdPermission();
  const { href, go } = usePatternRouter();
  const table = useRef<SdTableRef<ProductDto>>(null);
  const canOpenDetail = hasPermission('PATTERN_PRODUCT_R_DETAIL');

  const option = useMemo<SdTableOption<ProductDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items: (_, req) => products.list(req),
      sort: { enable: true },
      filter: {
        search: { containFields: ['code', 'name'], placeholder: 'Tìm theo mã hoặc tên sản phẩm' },
      },
      columns: [
        {
          field: 'code',
          title: 'Mã sản phẩm',
          type: 'string',
          width: '160px',
          sortable: true,
          cell: {
            templateRef: ({ item }) =>
              canOpenDetail ? (
                <SdHref url={href(['product', item.id, 'detail'])}>{item.code}</SdHref>
              ) : (
                item.code
              ),
          },
        },
        { field: 'name', title: 'Tên sản phẩm', type: 'string', minWidth: '240px', sortable: true },
        { field: 'unit', title: 'Đơn vị tính', type: 'string', width: '140px' },
        { field: 'price', title: 'Giá bán (₫)', type: 'number', width: '150px', sortable: true },
        {
          field: 'status',
          title: 'Trạng thái',
          type: 'values',
          width: '180px',
          option: { items: PRODUCT_STATUS_OPTIONS, valueField: 'id', displayField: 'name' },
          useBadge: (status) => productStatusBadge(status as ProductStatus),
        },
      ],
    }),
    [products, href, canOpenDetail],
  );

  return (
    <SdPageList
      title="Sản phẩm"
      description="Danh mục sản phẩm đang kinh doanh."
      child={child}
      headerRight={
        <div className="sd-pattern-actions">
          <SdPermission permission="PATTERN_PRODUCT_R_MENU">
            <SdButton title="Nhập/Xuất" suffixIcon="expand_more" type="outline" autoId="product-data-menu">
              {hasPermission('PATTERN_PRODUCT_C_IMPORT') && (
                <SdButtonItem prefixIcon="upload" onClick={() => go(href(['import']))}>
                  Nhập dữ liệu
                </SdButtonItem>
              )}
              {hasPermission('PATTERN_PRODUCT_R_EXPORT') && (
                <SdButtonItem prefixIcon="download" onClick={() => void table.current?.exportExcel()}>
                  Xuất dữ liệu
                </SdButtonItem>
              )}
            </SdButton>
          </SdPermission>
          <SdPermission permission="PATTERN_PRODUCT_C_CREATE">
            <SdButton
              title="Tạo mới"
              prefixIcon="add"
              type="fill"
              color="primary"
              autoId="product-create"
              onClick={() => go(href(['product', 'create']))}
            />
          </SdPermission>
        </div>
      }
    >
      <ReloadAfterChanges changes={products.changes} table={table} />
      <SdTable ref={table} autoId="product-list" option={option} />
    </SdPageList>
  );
}
\`\`\`

Tác vụ theo quyền và trạng thái, xác nhận trước khi đổi trạng thái, Từ chối bắt buộc lý do:

<!-- @source features/order/components/order-actions.tsx -->
\`\`\`tsx
import { useState } from 'react';
import { SdButton } from '@sdcorejs/react/components/button';
import { useSdConfirm } from '@sdcorejs/react/services/confirm';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import { canUpdateOrder, type OrderDto } from '../services/order.model.js';
import { OrderService } from '../services/order.service.js';

export interface OrderActionsProps {
  order: OrderDto;
  /** The order with its new status. */
  onChange: (order: OrderDto) => void;
}

const DONE = { submit: 'Đã gửi duyệt.', approve: 'Đã duyệt đơn.', reject: 'Đã từ chối đơn.' } as const;

/**
 * What the user may do with an order now. Each action asks first, and rejecting needs a reason. A failure leaves the
 * order as it is, to try again.
 */
export function OrderActions({ order, onChange }: OrderActionsProps) {
  const orders = useApiService(OrderService);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const [pending, setPending] = useState(false);

  /** Returns the reason for a rejection. Throws when the user says no. */
  async function ask(action: keyof typeof DONE): Promise<string | undefined> {
    if (action === 'reject')
      return confirm.withInput(\`Từ chối đơn \${order.code}. Lý do được gửi cho người lập đơn.\`, {
        title: 'Từ chối đơn hàng',
        label: 'Lý do từ chối',
        required: true,
        maxlength: 200,
        yesTitle: 'Từ chối',
        noTitle: 'Không',
        yesButtonColor: 'warning',
      });
    const approves = action === 'approve';
    await confirm.confirm(approves ? \`Duyệt đơn \${order.code}?\` : \`Gửi đơn \${order.code} cho người duyệt?\`, {
      title: approves ? 'Duyệt đơn hàng' : 'Gửi duyệt',
      yesTitle: approves ? 'Duyệt' : 'Gửi duyệt',
      noTitle: 'Không',
    });
    return undefined;
  }

  async function act(action: keyof typeof DONE) {
    let reason: string | undefined;
    try {
      reason = await ask(action);
    } catch {
      return;
    }
    setPending(true);
    try {
      onChange(await orders.act(action, { id: order.id, reason }));
      notify.success(DONE[action]);
    } catch (error) {
      notify.error(apiErrorMessage(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      {order.approval === 'submitted' && (
        <>
          <SdPermission permission="PATTERN_ORDER_U_REJECT">
            <SdButton
              title="Từ chối"
              prefixIcon="close"
              type="light"
              color="warning"
              autoId="order-reject"
              disabled={pending}
              onClick={() => void act('reject')}
            />
          </SdPermission>
          <SdPermission permission="PATTERN_ORDER_U_APPROVE">
            <SdButton
              title="Duyệt"
              prefixIcon="check"
              type="fill"
              color="success"
              autoId="order-approve"
              disabled={pending}
              onClick={() => void act('approve')}
            />
          </SdPermission>
        </>
      )}
      {canUpdateOrder(order) && (
        <>
          <SdPermission permission="PATTERN_ORDER_U_SUBMIT">
            <SdButton
              title="Gửi duyệt"
              prefixIcon="send"
              type="outline"
              autoId="order-submit"
              disabled={pending}
              onClick={() => void act('submit')}
            />
          </SdPermission>
          <SdPermission permission="PATTERN_ORDER_U_UPDATE">
            <SdButton
              title="Cập nhật đơn hàng"
              prefixIcon="edit"
              type="fill"
              color="primary"
              autoId="order-update"
              disabled={pending}
              onClick={() => go(href(['order', order.id, 'update']))}
            />
          </SdPermission>
        </>
      )}
    </>
  );
}
\`\`\`

Tác vụ hàng loạt báo kết quả từng phần, giữ các dòng lỗi đang chọn, cho thử lại phần lỗi:

<!-- @source features/order/components/use-order-bulk.ts -->
\`\`\`ts
import { useCallback, useState, type RefObject } from 'react';
import type { SdTableRef } from '@sdcorejs/react/components/table';
import { useSdConfirm } from '@sdcorejs/react/services/confirm';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { useApiService } from '../../../core/pattern-runtime.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import type { OrderAction, OrderActionReq, OrderDto } from '../services/order.model.js';
import { OrderService } from '../services/order.service.js';
import type { OrderBulkSummary } from './bulk-result.js';

type Target = OrderActionReq & { readonly code: string };
interface Run {
  readonly action: OrderAction;
  readonly targets: readonly Target[];
  readonly summary: OrderBulkSummary;
}

/** The actions on the selected orders. Orders that succeed leave the selection, the others stay for another attempt. */
export function useOrderBulk(table: RefObject<SdTableRef<OrderDto> | null>) {
  const orders = useApiService(OrderService);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const [last, setLast] = useState<Run | null>(null);

  const run = useCallback(
    async (action: OrderAction, targets: readonly Target[]) => {
      try {
        const { results } = await orders.bulk(
          action,
          targets.map(({ id, reason }) => ({ id, reason })),
        );
        const done = new Set(results.filter(({ ok }) => ok).map(({ id }) => id));
        setLast({
          action,
          targets,
          summary: {
            done: action === 'confirm' ? 'Đã xác nhận' : 'Đã hủy',
            total: results.length,
            failed: results
              .filter(({ ok }) => !ok)
              .map(({ id, message }) => ({
                id,
                code: targets.find((target) => target.id === id)?.code ?? id,
                message: message ?? 'Không thực hiện được.',
              })),
          },
        });
        const selected = table.current?.selectedItems ?? [];
        table.current?.select(
          selected.filter(({ id }) => done.has(id)),
          false,
        );
      } catch (error) {
        notify.error(apiErrorMessage(error));
      }
    },
    [orders, notify, table],
  );

  const confirmOrders = useCallback(
    async (items: readonly OrderDto[]) => {
      try {
        await confirm.confirm(\`Xác nhận \${items.length} đơn hàng đã chọn? Đơn chuyển sang Đang giao.\`, {
          title: 'Xác nhận đơn hàng',
          yesTitle: 'Xác nhận',
          noTitle: 'Không',
        });
      } catch {
        return;
      }
      await run(
        'confirm',
        items.map(({ id, code }) => ({ id, code })),
      );
    },
    [confirm, run],
  );

  const cancelOrders = useCallback(
    async (items: readonly OrderDto[]) => {
      let reason: string;
      try {
        reason = await confirm.withInput(
          \`Hủy \${items.length} đơn hàng đã chọn. Lý do được ghi vào từng đơn.\`,
          {
            title: 'Hủy đơn hàng',
            label: 'Lý do hủy',
            required: true,
            maxlength: 200,
            yesTitle: 'Hủy đơn',
            noTitle: 'Không hủy',
            yesButtonColor: 'error',
          },
        );
      } catch {
        return;
      }
      await run(
        'cancel',
        items.map(({ id, code }) => ({ id, code, reason })),
      );
    },
    [confirm, run],
  );

  function retryFailed() {
    if (!last) return;
    const failed = new Set(last.summary.failed.map(({ id }) => id));
    void run(
      last.action,
      last.targets.filter(({ id }) => failed.has(id)),
    );
  }

  return {
    result: last?.summary,
    dismiss: () => setLast(null),
    retryFailed,
    confirmOrders,
    cancelOrders,
  };
}
\`\`\`

<!-- @source features/order/components/bulk-result.tsx -->
\`\`\`tsx
import { SdInform } from '@sdcorejs/react/components/inform';

/** The answer to an action on several orders. */
export interface OrderBulkSummary {
  /** What happened, for example "Đã xác nhận". */
  readonly done: string;
  readonly total: number;
  readonly failed: readonly { readonly id: string; readonly code: string; readonly message: string }[];
}

export interface BulkResultProps {
  result: OrderBulkSummary;
  /** Runs the action again for the orders that failed. */
  onRetry: () => void;
  onDismiss: () => void;
}

/** "Đã xác nhận 8/10. 2 đơn lỗi." with the reason for each order, and a button that tries those again. */
export function BulkResult({ result: { done, total, failed }, onRetry, onDismiss }: BulkResultProps) {
  const some = failed.length > 0;
  return (
    <SdInform
      autoId="order-bulk-result"
      color={some ? 'warning' : 'success'}
      title={\`\${done} \${total - failed.length}/\${total}.\` + (some ? \` \${failed.length} đơn lỗi.\` : '')}
      description={failed.map(({ code, message }) => \`\${code}: \${message}\`).join(' ') || undefined}
      actionLabel={some ? 'Thử lại phần lỗi' : undefined}
      closable
      live
      onAction={onRetry}
      onClosed={onDismiss}
    />
  );
}
\`\`\`

## Quy tắc

- MUST có một nút chính nổi bật; nút phụ dùng kiểu nhẹ hơn và thứ tự ổn định.
- MUST tối đa ba tác vụ cấp ngoài trong mỗi vùng; từ bốn tác vụ, giữ hai tác vụ ưu tiên và gom từ tác vụ thứ ba vào "Thao tác khác".
- MUST dùng "Cập nhật <entity>", không dùng "Chỉnh sửa" (E5); nút cập nhật có icon \`edit\`.
- MUST kiểm tra quyền cho từng tác vụ và cho menu: \`SdPermission\` quanh nút, \`hasPermission(...) &&\` trước từng \`SdButtonItem\`. Không có menu rỗng khi mọi tác vụ con bị ẩn.
- MUST hỏi xác nhận trước Xóa, Duyệt, Từ chối và mọi tác vụ đổi trạng thái, cả từng bản ghi lẫn hàng loạt; Từ chối và Hủy bắt buộc lý do (E13).
- MUST báo kết quả hàng loạt theo từng bản ghi: "Đã xác nhận 8/10. 2 đơn lỗi.", giữ dòng lỗi đang chọn, có "Thử lại phần lỗi".
- MUST chặn bấm lặp khi tác vụ đang chạy (\`disabled\`, \`loading\`).

## Lỗi hay gặp

- Coi request hàng loạt trả 200 là thành công toàn bộ: API trả kết quả từng bản ghi, phải đọc.
- Bỏ chọn tất cả sau tác vụ hàng loạt: người dùng mất dấu các dòng lỗi.
- Bọc \`SdButtonItem\` trong component khác: \`SdButton\` chỉ đọc các mục là con trực tiếp, mục bị bọc không hiện trong menu.
- Tác vụ Cập nhật, Chi tiết trên dòng danh sách: mở chi tiết bằng link trên mã; cập nhật nằm ở chi tiết.
`,"docs/list.md":`# List

Danh sách có bảng: \`SdPageList\` + \`SdTable\`. Route mẫu: \`/pattern/product\` (đơn giản), \`/pattern/order\` (tab, score card, chọn nhiều, tác vụ hàng loạt), \`/pattern/customer\` (score card lọc), \`/pattern/category\` (bảng cây).

## Khi nào dùng / khi nào không

- Dùng cho màn có một bảng chính: tìm, lọc, phân trang, mở chi tiết.
- Danh sách và chi tiết cần cạnh nhau để xử lý nhanh từng mục: dùng [split](split.md).
- Một bản ghi duy nhất (cài đặt): dùng [form](form.md), không dựng danh sách một dòng.

## Code mẫu

Danh sách đơn giản: ô từ khóa, filter dưới cột, mã là link theo quyền, header có menu Nhập/Xuất và Tạo mới.

<!-- @source features/product/pages/list.page.tsx -->
\`\`\`tsx
import { useMemo, useRef, type ReactNode } from 'react';
import { SdButton, SdButtonItem } from '@sdcorejs/react/components/button';
import { SdTable, type SdTableOption, type SdTableRef } from '@sdcorejs/react/components/table';
import { SdHref } from '@sdcorejs/react/directives';
import { SdPageList } from '@sdcorejs/react/modules/layout';
import { SdPermission, useSdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { ReloadAfterChanges } from '../../../services/record-changes.js';
import {
  PRODUCT_STATUS_OPTIONS,
  productStatusBadge,
  type ProductDto,
  type ProductStatus,
} from '../services/product.model.js';
import { ProductService } from '../services/product.service.js';

/** \`child\` is the page of a product, or the one that creates it. */
export default function ListPage({ child }: { child: ReactNode }) {
  const products = useApiService(ProductService);
  const { hasPermission } = useSdPermission();
  const { href, go } = usePatternRouter();
  const table = useRef<SdTableRef<ProductDto>>(null);
  const canOpenDetail = hasPermission('PATTERN_PRODUCT_R_DETAIL');

  const option = useMemo<SdTableOption<ProductDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items: (_, req) => products.list(req),
      sort: { enable: true },
      filter: {
        search: { containFields: ['code', 'name'], placeholder: 'Tìm theo mã hoặc tên sản phẩm' },
      },
      columns: [
        {
          field: 'code',
          title: 'Mã sản phẩm',
          type: 'string',
          width: '160px',
          sortable: true,
          cell: {
            templateRef: ({ item }) =>
              canOpenDetail ? (
                <SdHref url={href(['product', item.id, 'detail'])}>{item.code}</SdHref>
              ) : (
                item.code
              ),
          },
        },
        { field: 'name', title: 'Tên sản phẩm', type: 'string', minWidth: '240px', sortable: true },
        { field: 'unit', title: 'Đơn vị tính', type: 'string', width: '140px' },
        { field: 'price', title: 'Giá bán (₫)', type: 'number', width: '150px', sortable: true },
        {
          field: 'status',
          title: 'Trạng thái',
          type: 'values',
          width: '180px',
          option: { items: PRODUCT_STATUS_OPTIONS, valueField: 'id', displayField: 'name' },
          useBadge: (status) => productStatusBadge(status as ProductStatus),
        },
      ],
    }),
    [products, href, canOpenDetail],
  );

  return (
    <SdPageList
      title="Sản phẩm"
      description="Danh mục sản phẩm đang kinh doanh."
      child={child}
      headerRight={
        <div className="sd-pattern-actions">
          <SdPermission permission="PATTERN_PRODUCT_R_MENU">
            <SdButton title="Nhập/Xuất" suffixIcon="expand_more" type="outline" autoId="product-data-menu">
              {hasPermission('PATTERN_PRODUCT_C_IMPORT') && (
                <SdButtonItem prefixIcon="upload" onClick={() => go(href(['import']))}>
                  Nhập dữ liệu
                </SdButtonItem>
              )}
              {hasPermission('PATTERN_PRODUCT_R_EXPORT') && (
                <SdButtonItem prefixIcon="download" onClick={() => void table.current?.exportExcel()}>
                  Xuất dữ liệu
                </SdButtonItem>
              )}
            </SdButton>
          </SdPermission>
          <SdPermission permission="PATTERN_PRODUCT_C_CREATE">
            <SdButton
              title="Tạo mới"
              prefixIcon="add"
              type="fill"
              color="primary"
              autoId="product-create"
              onClick={() => go(href(['product', 'create']))}
            />
          </SdPermission>
        </div>
      }
    >
      <ReloadAfterChanges changes={products.changes} table={table} />
      <SdTable ref={table} autoId="product-list" option={option} />
    </SdPageList>
  );
}
\`\`\`

Trang chi tiết, tạo và cập nhật là route con của danh sách và vào \`SdPageList\` qua \`child\`, nên quay lại vẫn giữ bộ lọc, trang và vị trí cuộn:

<!-- @source features/product/routes.tsx -->
\`\`\`tsx
import { lazy } from 'react';
import type { PatternRoute } from '../../core/routing/pattern-route.js';
import { ProductRecord } from './components/product-record.js';

const ListPage = lazy(() => import('./pages/list.page.js'));
const CreatePage = lazy(() => import('./pages/create.page.js'));
const DetailPage = lazy(() => import('./pages/detail.page.js'));
const UpdatePage = lazy(() => import('./pages/update.page.js'));

/** Detail, create and update take the place of the list. It keeps its filters, its page and its scroll position. */
export const routes: readonly PatternRoute[] = [
  {
    path: '',
    permission: 'PATTERN_PRODUCT_R_LIST',
    render: ({ child }) => <ListPage child={child} />,
    children: [
      {
        path: 'create',
        permission: 'PATTERN_PRODUCT_C_CREATE',
        render: () => <CreatePage />,
      },
      {
        path: ':id/detail',
        permission: 'PATTERN_PRODUCT_R_DETAIL',
        render: ({ params: { id = '' } }) => (
          <ProductRecord id={id}>{(product) => <DetailPage product={product} />}</ProductRecord>
        ),
      },
      {
        path: ':id/update',
        permission: 'PATTERN_PRODUCT_U_UPDATE',
        render: ({ params: { id = '' } }) => (
          <ProductRecord id={id}>{(product) => <UpdatePage key={id} product={product} />}</ProductRecord>
        ),
      },
    ],
  },
];
\`\`\`

Tab, score card và request dùng chung một state. Khi trạng thái đổi, bảng tải lại từ trang 1. Mỗi tab của \`SdViewTabs\` là một view hệ thống có số đếm từ \`counts\`. Với \`autoId\` và \`syncQueryParams\`, tham số \`view-order-status\` giữ tab khi tải lại hoặc quay về từ trang con (E14).

Mở \`/pattern/order?view-order-status=shipping\` trong phiên mới sẽ hiện tab Đang giao. Công tắc Tab trạng thái phản ánh lựa chọn này trong lần xem hiện tại và giữ nguyên tùy chọn đã lưu cho các lần sau. Tắt công tắc hoặc chọn Mặc định sẽ xóa riêng tham số trạng thái, giữ các tham số khác và phần sau dấu \`#\`.

<!-- @source features/order/pages/list.page.tsx#state -->
\`\`\`tsx
/** One state for the tabs, the score cards and the request. Another status reads again from the first page. */
const [status, setStatus] = useState<OrderStatus | null>(null);
const [counts, setCounts] = useState<OrderCounts | 'loading' | 'error'>('loading');
const chosen = useRef(status);
useEffect(() => {
  if (chosen.current === status) return;
  chosen.current = status;
  table.current?.reloadFirstPage();
}, [status]);
\`\`\`

<!-- @source features/order/pages/list.page.tsx -->
\`\`\`tsx
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { PagingReq } from '@sdcorejs/utils/models';
import { SdButton } from '@sdcorejs/react/components/button';
import {
  SdTable,
  type SdTableColumn,
  type SdTableOption,
  type SdTableRef,
} from '@sdcorejs/react/components/table';
import {
  SdViewTabs,
  type SdViewTab,
  type SdViewTabCount,
} from '@sdcorejs/react/components/view-tabs';
import { useSdI18n } from '@sdcorejs/react/core';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPageList, type SdPageListDetail } from '@sdcorejs/react/modules/layout';
import { SdPermission, useSdPermission } from '@sdcorejs/react/modules/permission';
// Only in the pattern module: the drawer that turns the parts of this screen on and off. A real screen has one setup.
import { SettingsButton } from '../../../core/pattern-shell/settings/settings-button.js';
import { useApiService, usePatternSettings } from '../../../core/pattern-runtime.js';
import { queryOf, withQuery } from '../../../core/routing/pattern-address.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { ReloadAfterChanges } from '../../../services/record-changes.js';
import { BulkResult } from '../components/bulk-result.js';
import { OrderLink } from '../components/order-link.js';
import { SummaryCards } from '../components/summary-cards.js';
import { useOrderBulk } from '../components/use-order-bulk.js';
import {
  ORDER_CHANNELS,
  ORDER_PAYMENTS,
  ORDER_STATUS_OPTIONS,
  ORDER_WAREHOUSES,
  orderStatusBadge,
  type OrderCounts,
  type OrderDto,
  type OrderStatus,
} from '../services/order.model.js';
import { OrderService } from '../services/order.service.js';

/** \`SdViewTabs\` keeps the open tab under this name in the address. */
const STATUS_PARAM = 'view-order-status';

/** One tab for each status, after "Tất cả". \`meta.status\` is what the list asks for. */
const VIEWS: readonly SdViewTab<OrderDto>[] = [
  { id: 'all', label: 'Tất cả', scope: 'system', query: { filters: [] }, meta: { status: null } },
  ...ORDER_STATUS_OPTIONS.map(({ id, name }): SdViewTab<OrderDto> => ({
    id,
    label: name,
    scope: 'system',
    query: { filters: [{ field: 'status', operator: 'EQUAL', data: id }] },
    meta: { status: id },
  })),
];

const values = (items: readonly string[]) => ({
  items: items.map((value) => ({ value })),
  valueField: 'value',
  displayField: 'value',
});

/** With tabs for the status, the column has no filter for it. A field has one place to filter. */
const columnsOf = (withTabs: boolean): SdTableColumn<OrderDto>[] => [
  {
    field: 'code',
    title: 'Mã đơn',
    type: 'string',
    width: '130px',
    sortable: true,
    cell: { templateRef: ({ item }) => <OrderLink id={item.id} code={item.code} /> },
  },
  { field: 'customer', title: 'Khách hàng', type: 'string', minWidth: '180px' },
  { field: 'channel', title: 'Kênh', type: 'values', width: '130px', option: values(ORDER_CHANNELS) },
  {
    field: 'createdAt',
    title: 'Ngày tạo',
    type: 'date',
    width: '170px',
    filter: { type: 'daterange' },
    sortable: true,
  },
  { field: 'total', title: 'Tổng tiền (₫)', type: 'number', width: '130px', sortable: true },
  {
    field: 'status',
    title: 'Trạng thái',
    type: 'values',
    width: '150px',
    option: { items: ORDER_STATUS_OPTIONS, valueField: 'id', displayField: 'name' },
    useBadge: (status) => orderStatusBadge(status as OrderStatus),
    filter: withTabs ? { disabled: true } : undefined,
  },
];

export interface ListPageProps {
  child: ReactNode;
  /** Create and update are pages. The detail opens as the settings say, or as a page with \`?view=page\`. */
  detail?: SdPageListDetail;
}

export default function ListPage({ child, detail }: ListPageProps) {
  const orders = useApiService(OrderService);
  const notify = useSdNotify();
  const { t } = useSdI18n();
  const { hasPermission } = useSdPermission();
  const settings = usePatternSettings();
  const { url, href, go } = usePatternRouter();
  const table = useRef<SdTableRef<OrderDto>>(null);
  const { result, dismiss, retryFailed, confirmOrders, cancelOrders } = useOrderBulk(table);

  /** One state for the tabs, the score cards and the request. Another status reads again from the first page. */
  const [status, setStatus] = useState<OrderStatus | null>(null);
  const [counts, setCounts] = useState<OrderCounts | 'loading' | 'error'>('loading');
  const chosen = useRef(status);
  useEffect(() => {
    if (chosen.current === status) return;
    chosen.current = status;
    table.current?.reloadFirstPage();
  }, [status]);

  // An address with a status shows the tabs for this visit, without a change of the saved settings.
  const linked = queryOf(url).get(STATUS_PARAM);
  const [seenLink, setSeenLink] = useState<string | null>(null);
  const [tabsFromLink, setTabsFromLink] = useState(false);
  if (linked !== seenLink) {
    setSeenLink(linked);
    if (VIEWS.some(({ id }) => id === linked)) setTabsFromLink(true);
  }
  const showTabs = settings.tabs || tabsFromLink;
  // Turning the tabs on or off leads back to all orders.
  const [hadTabs, setHadTabs] = useState(showTabs);
  if (hadTabs !== showTabs) {
    setHadTabs(showTabs);
    if (!(showTabs && tabsFromLink)) setStatus(null);
  }
  const drawnTabs = useRef(showTabs);
  useEffect(() => {
    if (drawnTabs.current === showTabs) return;
    drawnTabs.current = showTabs;
    // The tabs are gone, but their status is still in the address. Turned on again they would open it.
    if (!showTabs && linked !== null) go(withQuery(url, { [STATUS_PARAM]: null }), { replace: true });
  }, [showTabs, linked, url, go]);

  const viewCounts = Object.fromEntries(
    VIEWS.map(({ id }): [string, SdViewTabCount] => [
      id,
      typeof counts === 'string' ? counts : counts[id as keyof OrderCounts],
    ]),
  );

  const canExport = hasPermission('PATTERN_ORDER_R_EXPORT');
  const canConfirm = hasPermission('PATTERN_ORDER_U_CONFIRM');
  const canPrint = hasPermission('PATTERN_ORDER_R_PRINT');
  const canCancel = hasPermission('PATTERN_ORDER_U_CANCEL');
  const option = useMemo<SdTableOption<OrderDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items(_: unknown, req: PagingReq<OrderDto>) {
        const filters = req.filters ?? [];
        // The numbers on tabs and cards follow the filters of the table, without the chosen status.
        orders.counts(filters).then(setCounts, () => setCounts('error'));
        return orders.list({
          ...req,
          filters: chosen.current
            ? [...filters, { field: 'status', operator: 'EQUAL', data: chosen.current }]
            : filters,
        });
      },
      sort: { enable: true },
      columns: columnsOf(showTabs),
      paginate: { pageSize: settings.pageSize, pages: [10, 20, 50] },
      selector: {
        visible: settings.selector,
        preserveSelection: true,
        actions: [
          {
            title: 'Xác nhận',
            icon: 'check',
            hidden: !canConfirm,
            click: (items) => void confirmOrders(items),
          },
          {
            title: 'In phiếu giao',
            icon: 'print',
            hidden: !canPrint,
            click: (items) => notify.info(\`Đã gửi \${items.length} phiếu giao tới máy in.\`),
          },
          {
            title: 'Hủy đơn',
            icon: 'cancel',
            color: 'error',
            hidden: !canCancel,
            click: (items) => void cancelOrders(items),
          },
        ],
      },
      reload: { visible: settings.footerButtons },
      export: settings.footerButtons && canExport ? { visible: 'EXCEL' } : undefined,
      config: { visible: settings.footerButtons },
      filter: {
        hideInlineFilter: !settings.inlineFilter || (settings.autoHide ? 'auto' : false),
        applyOn: settings.applyOn,
        search: {
          hideTerm: !settings.keyword,
          placeholder: 'Tìm theo mã đơn, khách hàng',
          containFields: ['code', 'customer'],
          // Only fields without a column. An \`invisible\` one waits in the setup of the table.
          filters: [
            ...(settings.warehouse
              ? [
                  {
                    field: 'warehouse',
                    title: 'Kho xuất',
                    type: 'values',
                    option: values(ORDER_WAREHOUSES),
                  } as const,
                ]
              : []),
            ...(settings.moreFilters
              ? ([
                  {
                    field: 'payment',
                    title: 'Thanh toán',
                    type: 'values',
                    option: values(ORDER_PAYMENTS),
                  },
                  { field: 'creator', title: 'Người tạo', type: 'string' },
                  { field: 'deliveredAt', title: 'Ngày giao', type: 'daterange' },
                  { field: 'source', title: 'Nguồn đơn', type: 'string', invisible: true },
                  { field: 'tracking', title: 'Mã vận đơn', type: 'string', invisible: true },
                  { field: 'note', title: 'Ghi chú nội bộ', type: 'string', invisible: true },
                ] as const)
              : []),
          ],
        },
      },
    }),
    [
      orders,
      notify,
      settings,
      showTabs,
      canExport,
      canConfirm,
      canPrint,
      canCancel,
      confirmOrders,
      cancelOrders,
    ],
  );

  return (
    <SdPageList
      title="Đơn hàng"
      description="Đơn bán lẻ từ mọi kênh."
      detail={detail ?? (queryOf(url).get('view') === 'page' ? 'page' : settings.detail)}
      autoCompact={settings.autoCompact}
      child={child}
      headerRight={
        <div className="sd-pattern-actions">
          <SettingsButton tabsFromLink={tabsFromLink} onTabsFromLinkChange={setTabsFromLink} />
          <SdPermission permission="PATTERN_ORDER_C_CREATE">
            <SdButton
              title="Tạo đơn hàng"
              prefixIcon="add"
              type="fill"
              color="primary"
              autoId="order-create"
              onClick={() => go(href(['order', 'create']))}
            />
          </SdPermission>
        </div>
      }
      subheader={
        showTabs && (
          <SdViewTabs
            autoId="order-status"
            syncQueryParams
            ariaLabel={t('core.module.pattern.order.status')}
            views={VIEWS}
            selectedId={status ?? 'all'}
            counts={viewCounts}
            onSdChange={(view) => setStatus((view.meta?.['status'] as OrderStatus | undefined) ?? null)}
          />
        )
      }
    >
      <ReloadAfterChanges changes={orders.changes} table={table} />
      {settings.score && (
        <SummaryCards
          counts={typeof counts === 'string' ? null : counts}
          status={status}
          onStatusChange={setStatus}
        />
      )}
      {result && <BulkResult result={result} onRetry={retryFailed} onDismiss={dismiss} />}
      <SdTable ref={table} autoId="orders" option={option} />
    </SdPageList>
  );
}
\`\`\`

## Quy tắc

- MUST dùng \`SdPageList\`; bảng chính là \`SdTable\` trực tiếp trong thân (hoặc nằm trong \`SdPageListMain\`). Không viết \`height\` hay \`overflow\` cho danh sách (E1).
- MUST giữ \`option\` của \`SdTable\` ổn định bằng \`useMemo\`: option mới là một bảng mới, mất trang, sắp xếp và lựa chọn. Điều kiện ngoài bảng (tab, score card) đọc qua ref rồi gọi \`reloadFirstPage()\`.
- MUST mở chi tiết bằng link trên mã hoặc tên ở cột dữ liệu đầu tiên. Không có tác vụ Xem/Cập nhật trên dòng, trên thanh chọn nhiều hay ở header.
- MUST hiện mã dạng chữ khi thiếu quyền xem chi tiết; tính cờ quyền một lần ở đầu component bằng \`useSdPermission().hasPermission(...)\`, không gọi trong từng ô.
- MUST đặt trang chi tiết, tạo, cập nhật là route con của danh sách và truyền vào \`child\`; \`detail="page"\` ẩn danh sách, \`detail="drawer"\` giữ danh sách trên màn và trang con tự hiện trong drawer. Drawer xem/sửa nhanh ([drawer](drawer.md)) không phải route con: mở bằng state, không đổi URL.
- MUST bọc từng trang con tải động bằng \`Suspense\` riêng (\`SdPatternRoutes\` đã làm sẵn): danh sách phía sau giữ nguyên và focus quay về dòng vừa mở. Một \`Suspense\` chung ở ngoài sẽ thay cả danh sách bằng màn chờ.
- MUST tải lại danh sách khi trang con hay drawer đã lưu thành công (service đếm số lần thay đổi, \`ReloadAfterChanges\` đọc số đó), không tải lại mỗi lần đóng.
- MUST giữ một chỗ lọc cho mỗi field (E6): field có cột lọc dưới cột; \`filter.search.filters\` chỉ chứa field không có cột; có tab trạng thái thì tắt filter dưới cột Trạng thái. Từ khóa và các ô của \`filter.search\` nằm chung một hàng phía trên bảng.
- MUST truyền nguyên \`PagingReq\` (tham số thứ hai của \`items\`) vào service; service chuyển sang định dạng của API.
- SHOULD giữ mặc định \`hideInlineFilter: false\`; màn ít dữ liệu dùng \`'auto'\`; không dùng \`true\` (E7).
- SHOULD gọi \`reloadFirstPage()\` khi một điều kiện ngoài bảng đổi; \`reload()\` giữ trang hiện tại.
- MUST dựng tab trạng thái bằng \`SdViewTabs\` (view hệ thống, \`meta\` mang trạng thái) và bật \`syncQueryParams\` kèm \`autoId\` để trạng thái lên URL; không tự ghi query param (E14). \`SdTabGroup\` dành cho tab có panel nội dung riêng.

## Lỗi hay gặp

- Viết \`option={{ ... }}\` ngay trong JSX: mỗi lần vẽ lại là một option mới, bảng tải lại liên tục.
- Bọc \`SdTable\` trong \`div\` có chiều cao cố định hoặc \`overflow: auto\`: sinh scrollbar thứ hai, paginator bị đẩy khỏi màn hình.
- Lọc trạng thái ở cả tab, score card và dưới cột: ba state lệch nhau, request không khớp thứ người dùng thấy.
- Đổi tab mà vẫn ở trang 3: danh sách rỗng dù có dữ liệu.
- Lấy dữ liệu của dòng làm chi tiết: dòng chỉ có vài field; chi tiết luôn tải bằng \`detail(id)\`.
`,"docs/record-360.md":`# Hồ sơ Record 360

Mở **Khách hàng** trong catalog và chọn một trong hai cách xem. Cả hai dùng chung bản ghi do \`CustomerRecord\` tải và drawer cập nhật. Mẫu dùng API giả lập của pattern. Khách hàng số 12 có dữ liệu để thử các liên kết, khách hàng số 39 minh họa hồ sơ trống.

## Tổng quan và tab chi tiết

Mở \`customer/12/360\` để xem chỉ số, quan hệ gần đây, thông tin chung và ghi chú. Chọn chỉ số Công nợ để mở bảng hóa đơn đã lọc Quá hạn. Sao chép URL của bảng để mở lại bộ lọc đó. Chọn Xem tất cả trong thẻ để vào tab tương ứng.

Số trên tab Đơn hàng và Tài liệu là tổng số bản ghi. Số đỏ trên tab Công nợ là số hóa đơn quá hạn. Mỗi thẻ Tổng quan chỉ tải tối đa năm dòng. Khi một thẻ lỗi, nút Thử lại tải riêng phần đó. Tab chi tiết tải ở lần mở đầu tiên. Vai trò Chỉ xem trong mẫu không có quyền xem công nợ.

Thẻ quan hệ dùng chung cho hai cách xem:

<!-- @source features/customer/components/customer-relation.tsx -->
\`\`\`tsx
import { useEffect, useState } from 'react';
import type { PagingRes } from '@sdcorejs/utils/models';
import { SdBadge, type SdBadgeData } from '@sdcorejs/react/components/badge';
import { SdSectionItem } from '@sdcorejs/react/components/section';
import { SdHref } from '@sdcorejs/react/directives';
import { useSdFormat } from '@sdcorejs/react/pipes';
import { SdIcon } from '@sdcorejs/react/modules/icon';
import { useSdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { RelationCard } from '../../../core/relation-card/relation-card.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { useResource, type Resource } from '../../../utils/use-resource.js';
import { orderStatusBadge } from '../../order/services/order.model.js';
import {
  debtStatusBadge,
  type CustomerDocumentDto,
  type CustomerRelationProps,
} from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';
import { DocumentPreview } from './document-preview.js';

const RELATIONS = {
  orders: { title: 'Đơn hàng gần đây', empty: 'Khách hàng chưa có đơn hàng.' },
  debts: { title: 'Công nợ', empty: 'Khách hàng không có công nợ.' },
  documents: { title: 'Tài liệu', empty: 'Khách hàng chưa có tài liệu.' },
  activity: { title: 'Hoạt động', empty: 'Khách hàng chưa có hoạt động.' },
} as const;

export type CustomerRelationKind = keyof typeof RELATIONS;

interface RelationRow {
  id: string;
  title: string;
  date: string;
  datePrefix?: string;
  amount?: number;
  orderId?: string;
  badge?: SdBadgeData;
  document?: CustomerDocumentDto;
  category?: string;
  icon?: { name: string; color?: 'error' | 'success' | 'info' };
}

const fileSize = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const MEGABYTE = 1024 * 1024;

function fileIcon(extension: string): RelationRow['icon'] {
  if (extension === 'PDF') return { name: 'picture_as_pdf', color: 'error' };
  if (['XLS', 'XLSX', 'CSV'].includes(extension)) return { name: 'table_chart', color: 'success' };
  return { name: 'description', color: 'info' };
}
function documentRow(document: CustomerDocumentDto): RelationRow {
  const extension = document.name.split('.').pop()?.toUpperCase() ?? '';
  const size =
    document.size >= MEGABYTE
      ? fileSize.format(document.size / MEGABYTE) + ' MB'
      : fileSize.format(document.size / 1024) + ' KB';
  return {
    id: document.id,
    title: document.name,
    date: document.uploadedAt,
    document,
    category: [extension, size].filter(Boolean).join(' · '),
    icon: fileIcon(extension),
  };
}

const rows = async <T,>(
  page: Promise<PagingRes<T>>,
  row: (item: T) => RelationRow,
): Promise<PagingRes<RelationRow>> => {
  const { items, total } = await page;
  return { items: items.map(row), total };
};

function readRelation(
  customers: CustomerService,
  kind: CustomerRelationKind,
  id: string,
  limit: number | undefined,
  signal: AbortSignal,
): Promise<PagingRes<RelationRow>> {
  switch (kind) {
    case 'orders':
      return rows(customers.orders(id, limit, { signal }), (order) => ({
        id: order.id,
        title: order.code,
        date: order.createdAt,
        orderId: order.id,
        amount: order.total,
        badge: orderStatusBadge(order.status),
      }));
    case 'debts':
      return rows(customers.debts(id, limit, { signal }), (debt) => ({
        id: debt.id,
        title: debt.orderCode,
        date: debt.dueDate,
        datePrefix: 'Hạn ',
        orderId: debt.orderId,
        amount: debt.amount,
        badge: debtStatusBadge(debt),
      }));
    case 'documents':
      return rows(customers.documents(id, limit, { signal }), documentRow);
    case 'activity':
      return rows(customers.activities(id, limit, { signal }), (event) => ({
        id: event.id,
        title: event.title,
        date: event.date,
        category: event.category,
        icon: { name: 'history' },
      }));
  }
}

export interface CustomerRelationCardProps extends CustomerRelationProps {
  kind: CustomerRelationKind;
  /** How many records to show. Null shows them all. */
  limit?: number | null;
  title?: string;
  autoId?: string;
  sectionId?: string;
  /** Address of all records of this kind. */
  more?: string;
  /** Debts past their date. The badge counts these. */
  overdueCount?: number;
  onStateChange?: (kind: CustomerRelationKind, state: Resource<unknown>['state']) => void;
}

/** The newest orders, debts, documents or events of a customer. Each card loads and fails for itself. */
export function CustomerRelation({
  customerId,
  version = 0,
  kind,
  limit = 5,
  title = RELATIONS[kind].title,
  autoId = 'customer-360-card-' + kind,
  sectionId,
  more,
  overdueCount = 0,
  onStateChange,
}: CustomerRelationCardProps) {
  const customers = useApiService(CustomerService);
  const { hasPermission } = useSdPermission();
  const { href } = usePatternRouter();
  const { date, number } = useSdFormat();
  const [shown, setShown] = useState<CustomerDocumentDto | null>(null);
  const { state, value, reload } = useResource([customerId, kind, limit, version].join(':'), (signal) =>
    readRelation(customers, kind, customerId, limit ?? undefined, signal),
  );
  useEffect(() => onStateChange?.(kind, state), [onStateChange, kind, state]);
  const canOpenOrder = hasPermission('PATTERN_ORDER_R_DETAIL');
  const page = state === 'ready' ? value : undefined;
  return (
    <>
      <RelationCard
        title={title}
        sectionId={sectionId}
        autoId={autoId}
        total={page?.total}
        totalLabel={overdueCount ? overdueCount + ' quá hạn' : null}
        totalColor={overdueCount ? 'error' : 'primary'}
        empty={!page?.items.length}
        emptyText={RELATIONS[kind].empty}
        state={state}
        more={more}
        onRetry={reload}
      >
        {page?.items.map((row) => (
          <SdSectionItem
            key={row.id}
            labelWidth="auto"
            itemLeft={
              <div className="sd-pattern-identity">
                {row.icon && (
                  <span className="sd-pattern-identity__icon" data-color={row.icon.color} aria-hidden="true">
                    <SdIcon name={row.icon.name} size="18px" />
                  </span>
                )}
                <div className="sd-pattern-two-lines">
                  {row.orderId && canOpenOrder ? (
                    <SdHref className="sd-pattern-link" url={href(['order', row.orderId, 'detail'])}>
                      {row.title}
                    </SdHref>
                  ) : row.document ? (
                    <button
                      type="button"
                      className="sd-pattern-link"
                      data-quiet=""
                      onClick={() => setShown(row.document!)}
                    >
                      {row.title}
                    </button>
                  ) : (
                    <span>{row.title}</span>
                  )}
                  <small>{row.category ?? (row.datePrefix ?? '') + date(row.date)}</small>
                </div>
              </div>
            }
          >
            <span className="sd-pattern-actions">
              {row.badge && <SdBadge type="round" color={row.badge.color} title={row.badge.title} />}
              {row.amount !== undefined ? (
                <span className="sd-pattern-number">{number(row.amount, 0)}</span>
              ) : (
                !row.document && <small className="sd-pattern-number">{date(row.date, 'dd/MM')}</small>
              )}
            </span>
          </SdSectionItem>
        ))}
      </RelationCard>
      {shown && <DocumentPreview document={shown} onClosed={() => setShown(null)} />}
    </>
  );
}
\`\`\`

## Hồ sơ một trang

Mở \`customer/12/sheet\` từ catalog. Chọn một mục trong mục lục để chia sẻ đường dẫn, ví dụ \`customer/12/sheet#tai-lieu\`. Mục lục hiện từ 1200px. Các phần quan hệ tải khi cuộn đến. Nút In hồ sơ chờ tất cả phần được phép xem tải xong rồi mở hộp thoại in. Nếu một phần lỗi, người dùng có thể thử in lại. Header hồ sơ 360 hiện có một nút cập nhật, bản một trang có lối vào riêng trong catalog.

## Mã nguồn của trang một trang

<!-- @source features/customer/pages/sheet.page.tsx -->
\`\`\`tsx
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdDataState } from '@sdcorejs/react/components/data-state';
import { SdInform } from '@sdcorejs/react/components/inform';
import { SdSection, SdSectionItem } from '@sdcorejs/react/components/section';
import { sdEmpty, useSdFormat } from '@sdcorejs/react/pipes';
import { SdPageDetail } from '@sdcorejs/react/modules/layout';
import { SdPermission, useSdPermission } from '@sdcorejs/react/modules/permission';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import type { Resource } from '../../../utils/use-resource.js';
import { CustomerRelation, type CustomerRelationKind } from '../components/customer-relation.js';
import { UpdateDrawer } from '../components/update-drawer.js';
import { customerStatusBadge, customerTypeName } from '../services/customer.model.js';
import type { CustomerPageProps } from './profile.page.js';

const RELATIONS = [
  { kind: 'orders', id: 'don-hang', title: 'Đơn hàng' },
  { kind: 'debts', id: 'cong-no', title: 'Công nợ' },
  { kind: 'documents', id: 'tai-lieu', title: 'Tài liệu' },
  { kind: 'activity', id: 'hoat-dong', title: 'Hoạt động' },
] as const;

type States = Partial<Record<CustomerRelationKind, Resource<unknown>['state']>>;

/** Draws \`children\` once the place comes near the screen, or at once for printing. */
function WhenNear({ now, waiting, children }: { now: boolean; waiting: ReactNode; children: ReactNode }) {
  const [place, setPlace] = useState<HTMLElement | null>(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  if (now && !near) setNear(true);
  useEffect(() => {
    if (!place || near) return;
    const observer = new IntersectionObserver(
      (entries) => entries.some((entry) => entry.isIntersecting) && setNear(true),
      { rootMargin: '200px' },
    );
    observer.observe(place);
    return () => observer.disconnect();
  }, [place, near]);
  return <div ref={setPlace}>{near ? children : waiting}</div>;
}

/** Everything about a customer below each other, to read and to print. Parts further down load when they come near. */
export default function SheetPage({ customer, onSaved }: CustomerPageProps) {
  const { hasPermission } = useSdPermission();
  const { href } = usePatternRouter();
  const { date } = useSdFormat();
  const [updating, setUpdating] = useState(false);
  const [versions, setVersions] = useState<Partial<Record<CustomerRelationKind, number>>>({});
  const [states, setStates] = useState<States>({});
  const [printing, setPrinting] = useState(false);
  const [printError, setPrintError] = useState(false);
  const relations = RELATIONS.filter(
    ({ kind }) => kind !== 'debts' || hasPermission('PATTERN_CUSTOMER_R_DEBTS'),
  );
  const answers = relations.map(({ kind }) => states[kind]);
  const settled = answers.every((state) => state === 'ready' || state === 'error');
  const failed = answers.includes('error');

  const report = useCallback(
    (kind: CustomerRelationKind, state: Resource<unknown>['state']) =>
      setStates((old) => ({ ...old, [kind]: state })),
    [],
  );
  const reread = (kinds: readonly CustomerRelationKind[]) => {
    setVersions((old) => ({
      ...old,
      ...Object.fromEntries(kinds.map((kind) => [kind, (old[kind] ?? 0) + 1])),
    }));
    setStates((old) => ({ ...old, ...Object.fromEntries(kinds.map((kind) => [kind, 'loading'])) }));
  };

  useEffect(() => {
    if (!printing || !settled) return;
    // The last answers are on the page now. The dialog of the browser stops everything else.
    const timer = setTimeout(() => {
      setPrinting(false);
      setPrintError(failed);
      if (!failed) window.print();
    });
    return () => clearTimeout(timer);
  }, [printing, settled, failed]);

  function print() {
    setPrintError(false);
    reread(relations.map(({ kind }) => kind).filter((kind) => states[kind] === 'error'));
    setPrinting(true);
  }

  return (
    <>
      <SdPageDetail
        toc
        className="sd-pattern-sheet"
        title={\`Hồ sơ khách hàng #\${customer.code}\`}
        description={\`\${customer.name} · \${customerTypeName(customer.type)}\`}
        badges={[customerStatusBadge(customer.status)]}
        backLink={href(['customer'])}
        headerRight={
          <div className="sd-pattern-actions">
            <SdButton
              title="In hồ sơ"
              type="light"
              color="primary"
              prefixIcon="print"
              autoId="customer-sheet-print"
              loading={printing}
              onClick={print}
            />
            <SdPermission permission="PATTERN_CUSTOMER_U_UPDATE">
              <SdButton
                title="Cập nhật khách hàng"
                type="fill"
                color="primary"
                prefixIcon="edit"
                autoId="customer-sheet-update"
                onClick={() => setUpdating(true)}
              />
            </SdPermission>
          </div>
        }
      >
        {printError && (
          <SdInform
            error
            live
            description="Chưa thể in vì một phần hồ sơ chưa tải được. Bấm In hồ sơ để thử lại."
          />
        )}
        <div className="sd-pattern-stack">
          <SdSection id="thong-tin" title="Thông tin chung" dividers="header">
            <SdSectionItem label="Mã khách hàng">{customer.code}</SdSectionItem>
            <SdSectionItem label="Tên khách hàng">{customer.name}</SdSectionItem>
            <SdSectionItem label="Loại khách hàng">
              {customerTypeName(customer.type) + (customer.tier === 'vip' ? ' · VIP' : '')}
            </SdSectionItem>
            {customer.type === 'business' && (
              <SdSectionItem label="Mã số thuế">{sdEmpty(customer.taxCode)}</SdSectionItem>
            )}
            <SdSectionItem label="Ngày tạo">{date(customer.createdAt)}</SdSectionItem>
            <SdSectionItem label="Ghi chú">{sdEmpty(customer.note)}</SdSectionItem>
          </SdSection>
          <SdSection id="lien-he" title="Liên hệ" dividers="header">
            <SdSectionItem label="Email">{customer.email}</SdSectionItem>
            <SdSectionItem label="Điện thoại">{customer.phone}</SdSectionItem>
            <SdSectionItem label="Địa chỉ">{sdEmpty(customer.address)}</SdSectionItem>
          </SdSection>
          {relations.map(({ kind, id, title }) => (
            <WhenNear
              key={kind}
              now={printing}
              waiting={
                <SdSection id={id} title={title} dividers="header">
                  <SdDataState compact state="loading" />
                </SdSection>
              }
            >
              <CustomerRelation
                customerId={customer.id}
                kind={kind}
                title={title}
                limit={null}
                sectionId={id}
                autoId={'customer-sheet-section-' + id}
                more={href(['customer', customer.id, '360'], { tab: kind })}
                version={versions[kind]}
                onStateChange={report}
              />
            </WhenNear>
          ))}
        </div>
      </SdPageDetail>
      {updating && (
        <UpdateDrawer
          id={customer.id}
          onSaved={(saved) => {
            onSaved(saved);
            reread(['activity']);
          }}
          onClosed={() => setUpdating(false)}
        />
      )}
    </>
  );
}
\`\`\`
`,"docs/relation.md":`# Relation

Hiện bản ghi liên quan theo ID bằng \`cachedDetail(id)\` của service sở hữu entity và hook \`useResource\`. Mẫu: điện thoại khách trên chi tiết đơn hàng, tên sản phẩm trên dòng hàng.

## Khi nào dùng / khi nào không

- Dùng khi bản ghi chỉ có ID của entity khác và màn cần tên, mã hay field khác của entity đó.
- Response đã có tên (chứng từ giữ snapshot tên khách lúc lập đơn): hiện snapshot, không tra lại tên hiện tại.

## Code mẫu

Một component nhỏ hiện tên theo ID, dùng được trong ô của bảng:

<!-- @source features/order/components/lines-view.tsx -->
\`\`\`tsx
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
\`\`\`

Service sở hữu cache và chia sẻ request theo ID; lỗi tra cứu không được giữ lại:

<!-- @source features/customer/services/customer.service.ts -->
\`\`\`ts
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
  /** Records by ID for relations and for the chosen value of \`CustomerSelect\`. */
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

  /** \`detail(id)\`, kept for as long as the screens are open. */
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
\`\`\`

## Quy tắc

- MUST gọi service của đúng entity (\`useApiService(ProductService)\`); component không tự gọi HTTP.
- MUST không gọi API khi ID rỗng: \`useResource(null, …)\` không tải gì.
- MUST để service chia sẻ request theo ID; nhiều dòng cùng ID chỉ một request. Bản ghi vừa lưu bị bỏ khỏi cache.
- MUST phân biệt đang tải, lỗi và rỗng: tên không tải được không được hiện như một ô trống.
- SHOULD hiện placeholder của Core (\`sdEmpty\`, \`SdView\`) khi giá trị rỗng; không tự viết \`--\`.

## Lỗi hay gặp

- Gọi API ngay khi vẽ ô: mỗi lần vẽ lại là một request.
- Bắt lỗi tra cứu rồi trả \`null\` như thành công: người dùng thấy \`--\` thay vì biết là lỗi.
- Hiện ID thô thay cho tên.
`,"docs/select.md":`# Select

Chọn entity hoặc enum qua wrapper của feature sở hữu entity. Mẫu: \`ProductSelect\` và \`CustomerSelect\` (dòng đơn hàng, đầu đơn hàng), \`ProductStatusSelect\`, \`CustomerTypeSelect\`.

## Khi nào dùng / khi nào không

- Dùng wrapper mỗi khi một màn chọn entity của feature khác, hoặc chọn một enum của entity.
- Danh sách lựa chọn cố định chỉ dùng một lần trong chính feature (kênh bán của đơn hàng): \`SdSelect\` với hằng số trong \`<entity>.model.ts\` là đủ.

## Code mẫu

Entity: lựa chọn mới chỉ gồm bản ghi đang hoạt động (\`SEARCH\`); giá trị đã chọn tải theo ID (\`VALUE\`) nên bản ghi đã ngừng vẫn hiện khi cập nhật. Option hai dòng có avatar:

<!-- @source features/customer/components/customer-select.tsx -->
\`\`\`tsx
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
\`\`\`

<!-- @source features/product/components/product-select.tsx -->
\`\`\`tsx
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
  /** Error of the API for this field, for example \`lines.0.productId\`. */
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
\`\`\`

Enum: options và label thuộc model của feature:

<!-- @source features/product/components/product-status-select.tsx -->
\`\`\`tsx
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
\`\`\`

## Quy tắc

- MUST đặt wrapper trong \`components/\` của feature sở hữu entity; màn dùng nó (đơn hàng) không tự gọi API của entity khác, không khai báo lại \`items\`, \`valueField\`, \`displayField\`.
- MUST tách lựa chọn mới (\`SEARCH\`, có điều kiện như đang hoạt động) với giá trị đã chọn (\`VALUE\`, tải theo ID kể cả bản ghi đã ngừng).
- MUST giữ hàm tìm kiếm ổn định bằng \`useMemo\`: hàm mới là một nguồn mới, giá trị đã chọn bị tải lại.
- MUST giữ option tối đa hai dòng: dòng đầu là tên, dòng hai là mã và thông tin phân biệt; trong bảng nhập liệu, giá trị đã chọn chỉ hiện gọn trong ô.
- SHOULD mở cho nơi dùng những thuộc tính nơi đó cần (\`form\`, \`name\`, \`model\`, \`required\`, \`label\`), không mở cả bộ thuộc tính của \`SdSelect\`.

## Lỗi hay gặp

- Lọc bản ghi đang hoạt động ở client cho cả giá trị đã chọn: đơn của khách đã ngừng mở ra ô trống.
- Gọi \`detail(id)\` cho từng option: dùng kết quả tìm kiếm cho danh sách, chỉ tải theo ID cho giá trị đã chọn.
`,"docs/split.md":`# Split

Danh sách và chi tiết cạnh nhau để xử lý nhanh từng mục: \`SdPageList detail="none"\` + \`SdSplitter\` + route con \`:id\` trong panel phải. Route mẫu: \`/pattern/approval\`, \`/pattern/approval/:id\`.

## Khi nào dùng / khi nào không

- Dùng cho hộp xử lý: người dùng đi qua từng mục, duyệt hoặc từ chối, rồi sang mục kế.
- Xem chi tiết thỉnh thoảng: dùng [drawer](drawer.md) hoặc [detail](detail.md).

## Code mẫu

<!-- @source features/approval/pages/list.page.tsx -->
\`\`\`tsx
import { useContext, useMemo, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { SdDataState } from '@sdcorejs/react/components/data-state';
import { SdSplitter, SdSplitterPanel } from '@sdcorejs/react/components/splitter';
import { SdTable, type SdTableOption, type SdTableRef } from '@sdcorejs/react/components/table';
import { SdHref } from '@sdcorejs/react/directives';
import { useSdViewport } from '@sdcorejs/react/services/viewport';
import { SdPageList, SdPageListMain } from '@sdcorejs/react/modules/layout';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { ApprovalInboxContext, type ApprovalInbox } from '../components/approval-inbox.js';
import {
  APPROVAL_STATUS_OPTIONS,
  approvalStatusBadge,
  type ApprovalDto,
  type ApprovalStatus,
} from '../services/approval.model.js';
import { ApprovalService } from '../services/approval.service.js';

/** Fields and handles that use the arrow keys themselves. */
const OWN_KEYS = 'input, textarea, select, [contenteditable="true"], [role="separator"]';

/** The code of a request. The style sheet gives the row of the open one its color. */
function RequestLink({ item }: { item: ApprovalDto }) {
  const { href } = usePatternRouter();
  const open = useContext(ApprovalInboxContext)?.selectedId === item.id;
  return (
    <SdHref
      className="sd-pattern-link"
      url={href(['approval', item.id])}
      aria-current={open ? 'true' : undefined}
    >
      {item.code}
    </SdHref>
  );
}

export interface ListPageProps {
  /** The panel of the open request. */
  child: ReactNode;
  selectedId: string | null;
}

/**
 * The inbox for approvals: the list at the start, the open request beside it. ↑ and ↓ move through the list. After a
 * decision the next request opens, and the list keeps its filters.
 */
export default function ListPage({ child, selectedId }: ListPageProps) {
  const approvals = useApiService(ApprovalService);
  const { href, go } = usePatternRouter();
  const table = useRef<SdTableRef<ApprovalDto>>(null);

  const inbox = useMemo<ApprovalInbox>(
    () => ({
      selectedId,
      nextOf(id) {
        const rows = table.current?.dataItems ?? [];
        const index = rows.findIndex((row) => row.id === id);
        if (index < 0) return rows[0]?.id ?? null;
        return (rows[index + 1] ?? rows[index - 1])?.id ?? null;
      },
      refresh: () => table.current?.reload(),
    }),
    [selectedId],
  );

  const option = useMemo<SdTableOption<ApprovalDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items: (_, req) => approvals.list(req),
      filter: {
        search: {
          containFields: ['code', 'title', 'requester'],
          placeholder: 'Tìm theo mã, nội dung, người đề nghị',
        },
      },
      paginate: { pageSize: 20, pages: [20, 50] },
      columns: [
        {
          field: 'code',
          title: 'Mã',
          type: 'string',
          width: '96px',
          cell: { templateRef: ({ item }) => <RequestLink item={item} /> },
        },
        { field: 'title', title: 'Nội dung', type: 'string', minWidth: '140px' },
        { field: 'amount', title: 'Số tiền (₫)', type: 'number', width: '120px' },
        {
          field: 'status',
          title: 'Trạng thái',
          type: 'values',
          width: '152px',
          option: { items: APPROVAL_STATUS_OPTIONS, valueField: 'id', displayField: 'name' },
          useBadge: (status) => approvalStatusBadge(status as ApprovalStatus),
          // The inbox opens with the requests that wait. Another filter shows the decided ones.
          filter: { default: 'pending' },
        },
      ],
    }),
    [approvals],
  );

  // A phone has no arrow keys.
  const { isMobile } = useSdViewport();

  function move(event: KeyboardEvent<HTMLElement>) {
    const { key, target } = event;
    if ((key !== 'ArrowDown' && key !== 'ArrowUp') || !(target instanceof Element)) return;
    // Menus and dialogs lie outside the page and have arrow keys of their own.
    if (!event.currentTarget.contains(target) || target.closest(OWN_KEYS)) return;
    const rows = table.current?.dataItems ?? [];
    const index = rows.findIndex(({ id }) => id === selectedId);
    const next = rows[index < 0 ? 0 : index + (key === 'ArrowDown' ? 1 : -1)];
    if (!rows.length) return;
    event.preventDefault();
    if (next) go(href(['approval', next.id]));
  }

  return (
    <SdPageList
      title="Phê duyệt"
      description={'Đề nghị thanh toán chờ xử lý.' + (isMobile ? '' : ' Dùng ↑ ↓ để chuyển mục.')}
      detail="none"
    >
      <SdPageListMain>
        <ApprovalInboxContext value={inbox}>
          <div className="sd-pattern-approval" data-open={child ? '' : undefined} onKeyDown={move}>
            <SdSplitter storageKey="sd-pattern.approval.splitter">
              {/* The list has a width in pixels. The request gets the rest. */}
              <SdSplitterPanel
                panelId="list"
                size={520}
                unit="px"
                minSize={360}
                maxSize={760}
                aria-label="Danh sách đề nghị"
              >
                <div className="sd-pattern-approval__list">
                  <SdTable ref={table} autoId="approval-list" option={option} />
                </div>
              </SdSplitterPanel>
              <SdSplitterPanel panelId="detail" size={1} aria-label="Chi tiết đề nghị">
                <div className="sd-pattern-approval__detail">
                  {child ?? (
                    <SdDataState
                      state="empty"
                      icon="inbox"
                      title="Chọn một mục"
                      message="Chọn một đề nghị bên trái để xem chi tiết và xử lý."
                    />
                  )}
                </div>
              </SdSplitterPanel>
            </SdSplitter>
          </div>
        </ApprovalInboxContext>
      </SdPageListMain>
    </SdPageList>
  );
}
\`\`\`

Panel chi tiết: mục cũ còn trên màn tới khi mục mới tải xong; xử lý xong thì tự mở mục kế trong danh sách đang lọc:

<!-- @source features/approval/components/approval-panel.tsx -->
\`\`\`tsx
import { useContext, useState } from 'react';
import { SdBadge } from '@sdcorejs/react/components/badge';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdDataState } from '@sdcorejs/react/components/data-state';
import { SdSection, SdSectionItem } from '@sdcorejs/react/components/section';
import { SdHref } from '@sdcorejs/react/directives';
import { sdEmpty, useSdFormat } from '@sdcorejs/react/pipes';
import { useSdConfirm } from '@sdcorejs/react/services/confirm';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdIcon } from '@sdcorejs/react/modules/icon';
import { SdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { RECORD_TIMEOUT, recordOf } from '../../../core/routing/pattern-record.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { apiErrorMessage, apiErrorStatus } from '../../../utils/api-error.js';
import { useResource } from '../../../utils/use-resource.js';
import { approvalStatusBadge, type ApprovalDto } from '../services/approval.model.js';
import { ApprovalService } from '../services/approval.service.js';
import { ApprovalInboxContext } from './approval-inbox.js';

/**
 * A payment request beside the list. The last request stays on the screen until the next one is there, so moving through
 * the list does not flicker.
 */
export function ApprovalPanel({ id }: { id: string }) {
  const approvals = useApiService(ApprovalService);
  const { state, value, error, reload, set } = useResource(id, (signal) =>
    recordOf(id, approvals.detail(id, { signal, timeout: RECORD_TIMEOUT })),
  );
  const [shown, setShown] = useState(value);
  if (value && value !== shown) setShown(value);
  if (state === 'error') {
    const status = apiErrorStatus(error);
    return (
      <SdDataState
        state={status === 404 ? 'not-found' : status === 403 ? 'forbidden' : 'error'}
        retryable={status !== 404 && status !== 403}
        onRetry={reload}
      />
    );
  }
  if (!shown) return <SdDataState state="loading" />;
  return <Request key={shown.id} item={shown} busy={state === 'loading'} onChange={set} />;
}

interface RequestProps {
  item: ApprovalDto;
  /** Another request is on its way. */
  busy: boolean;
  onChange: (item: ApprovalDto) => void;
}

function Request({ item, busy, onChange }: RequestProps) {
  const approvals = useApiService(ApprovalService);
  const inbox = useContext(ApprovalInboxContext);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const { datetime, number } = useSdFormat();
  const [pending, setPending] = useState(false);

  /** Returns the reason for a rejection. Throws when the user says no. */
  async function ask(action: 'approve' | 'reject'): Promise<string | undefined> {
    if (action === 'reject')
      return confirm.withInput(\`Từ chối \${item.code}. Lý do được gửi cho \${item.requester}.\`, {
        title: 'Từ chối đề nghị',
        label: 'Lý do từ chối',
        required: true,
        maxlength: 200,
        yesTitle: 'Từ chối',
        noTitle: 'Không',
        yesButtonColor: 'warning',
      });
    await confirm.confirm(\`Duyệt \${item.code}: \${item.title}?\`, {
      title: 'Duyệt đề nghị',
      yesTitle: 'Duyệt',
      noTitle: 'Không',
    });
    return undefined;
  }

  /** Decides, then opens the next request of the list as it is filtered now. */
  async function decide(action: 'approve' | 'reject') {
    let reason: string | undefined;
    try {
      reason = await ask(action);
    } catch {
      return;
    }
    setPending(true);
    try {
      const next = inbox?.nextOf(item.id);
      onChange(await approvals[action]({ id: item.id, reason }));
      notify.success((action === 'approve' ? 'Đã duyệt ' : 'Đã từ chối ') + item.code + '.');
      inbox?.refresh();
      go(href(next ? ['approval', next] : ['approval']));
    } catch (error) {
      notify.error(apiErrorMessage(error));
    } finally {
      setPending(false);
    }
  }

  const blocked = pending || busy;
  return (
    <article className="sd-pattern-approval__request" aria-label={'Đề nghị ' + item.code} aria-busy={busy}>
      <header className="sd-pattern-approval__header">
        <div className="sd-pattern-two-lines">
          {/* On a phone the request takes the place of the list. */}
          <SdHref className="sd-pattern-approval__back sd-pattern-link" url={href(['approval'])}>
            <SdIcon name="arrow_back" /> Danh sách
          </SdHref>
          <div className="sd-pattern-actions">
            <div className="sd-pattern-approval__title" role="heading" aria-level={2}>
              {\`\${item.code} · \${item.title}\`}
            </div>
            <SdBadge {...approvalStatusBadge(item.status)} />
          </div>
          <small>{\`\${item.requester} · \${item.department}\`}</small>
        </div>
        {item.status === 'pending' && (
          <div className="sd-pattern-actions">
            <SdPermission permission="PATTERN_APPROVAL_U_REJECT">
              <SdButton
                title="Từ chối"
                prefixIcon="close"
                type="light"
                color="warning"
                autoId="approval-reject"
                disabled={blocked}
                onClick={() => void decide('reject')}
              />
            </SdPermission>
            <SdPermission permission="PATTERN_APPROVAL_U_APPROVE">
              <SdButton
                title="Duyệt"
                prefixIcon="check"
                type="fill"
                color="success"
                autoId="approval-approve"
                disabled={blocked}
                onClick={() => void decide('approve')}
              />
            </SdPermission>
          </div>
        )}
      </header>
      <SdSection title="Thông tin đề nghị">
        <SdSectionItem label="Số tiền (₫)">{number(item.amount, 0)}</SdSectionItem>
        <SdSectionItem label="Ngày gửi">{datetime(item.submittedAt)}</SdSectionItem>
        <SdSectionItem label="Ghi chú">{sdEmpty(item.note)}</SdSectionItem>
        <SdSectionItem label="Lý do từ chối">{sdEmpty(item.reason)}</SdSectionItem>
      </SdSection>
    </article>
  );
}
\`\`\`

Danh sách cho panel biết mục kế và cách tải lại qua một context:

<!-- @source features/approval/components/approval-inbox.ts -->
\`\`\`ts
import { createContext } from 'react';

/** What the panel of a request knows about the list beside it. */
export interface ApprovalInbox {
  readonly selectedId: string | null;
  /** The row after \`id\` on the page, or the one before it for the last row. Null when there is no other. */
  readonly nextOf: (id: string) => string | null;
  /** Reads the list again, with the same filters and on the same page. */
  readonly refresh: () => void;
}

export const ApprovalInboxContext = createContext<ApprovalInbox | null>(null);
\`\`\`

<!-- @source features/approval/routes.tsx -->
\`\`\`tsx
import { lazy } from 'react';
import type { PatternRoute } from '../../core/routing/pattern-route.js';
import { ApprovalPanel } from './components/approval-panel.js';

const ListPage = lazy(() => import('./pages/list.page.js'));

/** The detail has an address of its own and shows beside the list. */
export const routes: readonly PatternRoute[] = [
  {
    path: '',
    permission: 'PATTERN_APPROVAL_R_LIST',
    render: ({ child, openParams }) => <ListPage child={child} selectedId={openParams?.['id'] ?? null} />,
    children: [
      {
        path: ':id',
        permission: 'PATTERN_APPROVAL_R_DETAIL',
        // One panel for all requests: moving to the next one does not start it again.
        render: ({ params: { id = '' } }) => <ApprovalPanel id={id} />,
      },
    ],
  },
];
\`\`\`

## Quy tắc

- MUST dùng \`detail="none"\` và tự đặt màn con vào panel phải. Bọc \`SdSplitter\` trong \`SdPageListMain\` để vùng chia đôi lấp phần còn lại của trang.
- MUST hiện trạng thái trống ("Chọn một mục") khi chưa mở mục nào.
- MUST cho ↑ ↓ chuyển mục khi focus không ở ô nhập hay thanh kéo; tô nền dòng đang mở.
- MUST giữ bộ lọc, trang và vị trí cuộn khi chuyển mục và sau khi xử lý; tải lại bằng \`reload()\`.
- MUST cho panel danh sách bề rộng px (\`unit="px"\`) với \`minSize\`/\`maxSize\` px, panel chi tiết không có \`unit\` nhận phần còn lại; nội dung của panel cao 100% để bảng lấp chiều cao và paginator luôn hiện.
- SHOULD lưu bề rộng panel (\`storageKey\` của \`SdSplitter\`).
- SHOULD dưới 768px cho chi tiết thay hẳn danh sách, có liên kết quay lại.

## Lỗi hay gặp

- Để \`SdPageList\` mặc định (\`detail="page"\`): màn con hiện thay chỗ cả danh sách, không còn cạnh nhau.
- Đưa ID đang mở vào \`option\` của bảng để tô nền: mỗi lần chuyển mục là một option mới, bảng tải lại. Đọc ID qua context trong ô, hoặc tô nền bằng CSS.
- Dựng lại panel cho mỗi ID: màn nhấp nháy khi giữ ↓. Giữ panel, chỉ đổi dữ liệu.
- Đặt \`minSize={360}\` lên panel không có \`unit="px"\` để giữ chỗ cho chi tiết: với panel chia theo tỉ lệ, \`minSize\` là trọng số chứ không phải px, nên không kéo được. Giới hạn bằng \`maxSize\` px của panel danh sách.
- Chọn mục kế sau khi đã tải lại danh sách: mục vừa xử lý đã biến mất khỏi bộ lọc, vị trí kế bị lệch. Lấy mục kế trước khi tải lại.
`,"docs/states.md":`# States

Đang tải, rỗng, lỗi và thiếu quyền. Thanh công cụ của \`/pattern\` đổi độ trễ, lỗi giả lập (500, timeout, 404, 403) và vai trò để xem từng trạng thái trên mọi route; drawer "Tùy chỉnh hiển thị" của \`/pattern/order\` ép trạng thái đọc của danh sách.

## Khi nào dùng / khi nào không

- Mọi vùng tải dữ liệu đều có trạng thái đang tải, rỗng và lỗi riêng.
- Bảng \`SdTable\` đã tự có ba trạng thái này: không bọc thêm.

## Code mẫu

Tab Tài liệu tải ở lần mở đầu tiên và dùng trạng thái của \`SdTable\`.

<!-- @source features/customer/components/documents-view.tsx -->
\`\`\`tsx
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
\`\`\`

Bản ghi của trang tải trước khi trang mở; \`PatternRecord\` chuyển 404, 403, lỗi mạng thành trang lỗi của ứng dụng:

<!-- @source features/customer/components/customer-record.tsx -->
\`\`\`tsx
import type { ReactNode } from 'react';
import { useApiService } from '../../../core/pattern-runtime.js';
import { PatternRecord, RECORD_TIMEOUT, recordOf } from '../../../core/routing/pattern-record.js';
import type { CustomerDto } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';

export interface CustomerRecordProps {
  id: string;
  /** \`onSaved\` takes the record that a save returned, so the page shows it without another request. */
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
\`\`\`

Quyền vào từng route:

<!-- @source features/order/routes.tsx -->
\`\`\`tsx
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
\`\`\`

## Quy tắc

- MUST tải bản ghi bắt buộc trước khi dựng trang; không mở trang rồi mới báo lỗi. Ứng dụng quyết định trang lỗi bằng \`renderFailure\` của \`SdPatternRoutes\`.
- MUST có lối quay lại trên trang không tìm thấy, không có quyền và lỗi: nút về danh sách, hoặc về trang đầu khi người dùng cũng không được xem danh sách.
- MUST khai báo \`permission\` cho mọi route có dữ liệu.
- MUST giữ các vùng phụ (tab của hồ sơ, relation) có trạng thái riêng; lỗi một vùng không làm hỏng cả trang.
- MUST không biến lỗi thành dữ liệu rỗng thành công; có nút thử lại khi lỗi có thể hết.
- MUST giữ dữ liệu người dùng đã nhập khi lưu lỗi (500, timeout).
- SHOULD dùng \`SdDataState\` cho vùng không phải bảng; \`retryable\` khi thử lại có ý nghĩa.

## Lỗi hay gặp

- Bắt lỗi API rồi trả mảng rỗng: người dùng thấy "Không có dữ liệu" khi máy chủ đang lỗi.
- Chỉ ẩn nút theo quyền mà không chặn route: mở URL trực tiếp vẫn vào được.
- Bỏ qua câu trả lời đến muộn: đổi bản ghi khi request cũ còn chạy thì dữ liệu cũ đè dữ liệu mới. \`useResource\` hủy request của khóa cũ.
`,"features/approval/components/approval-inbox.ts":`import { createContext } from 'react';

/** What the panel of a request knows about the list beside it. */
export interface ApprovalInbox {
  readonly selectedId: string | null;
  /** The row after \`id\` on the page, or the one before it for the last row. Null when there is no other. */
  readonly nextOf: (id: string) => string | null;
  /** Reads the list again, with the same filters and on the same page. */
  readonly refresh: () => void;
}

export const ApprovalInboxContext = createContext<ApprovalInbox | null>(null);
`,"features/approval/components/approval-panel.tsx":`import { useContext, useState } from 'react';
import { SdBadge } from '@sdcorejs/react/components/badge';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdDataState } from '@sdcorejs/react/components/data-state';
import { SdSection, SdSectionItem } from '@sdcorejs/react/components/section';
import { SdHref } from '@sdcorejs/react/directives';
import { sdEmpty, useSdFormat } from '@sdcorejs/react/pipes';
import { useSdConfirm } from '@sdcorejs/react/services/confirm';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdIcon } from '@sdcorejs/react/modules/icon';
import { SdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { RECORD_TIMEOUT, recordOf } from '../../../core/routing/pattern-record.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { apiErrorMessage, apiErrorStatus } from '../../../utils/api-error.js';
import { useResource } from '../../../utils/use-resource.js';
import { approvalStatusBadge, type ApprovalDto } from '../services/approval.model.js';
import { ApprovalService } from '../services/approval.service.js';
import { ApprovalInboxContext } from './approval-inbox.js';

/**
 * A payment request beside the list. The last request stays on the screen until the next one is there, so moving through
 * the list does not flicker.
 */
export function ApprovalPanel({ id }: { id: string }) {
  const approvals = useApiService(ApprovalService);
  const { state, value, error, reload, set } = useResource(id, (signal) =>
    recordOf(id, approvals.detail(id, { signal, timeout: RECORD_TIMEOUT })),
  );
  const [shown, setShown] = useState(value);
  if (value && value !== shown) setShown(value);
  if (state === 'error') {
    const status = apiErrorStatus(error);
    return (
      <SdDataState
        state={status === 404 ? 'not-found' : status === 403 ? 'forbidden' : 'error'}
        retryable={status !== 404 && status !== 403}
        onRetry={reload}
      />
    );
  }
  if (!shown) return <SdDataState state="loading" />;
  return <Request key={shown.id} item={shown} busy={state === 'loading'} onChange={set} />;
}

interface RequestProps {
  item: ApprovalDto;
  /** Another request is on its way. */
  busy: boolean;
  onChange: (item: ApprovalDto) => void;
}

function Request({ item, busy, onChange }: RequestProps) {
  const approvals = useApiService(ApprovalService);
  const inbox = useContext(ApprovalInboxContext);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const { datetime, number } = useSdFormat();
  const [pending, setPending] = useState(false);

  /** Returns the reason for a rejection. Throws when the user says no. */
  async function ask(action: 'approve' | 'reject'): Promise<string | undefined> {
    if (action === 'reject')
      return confirm.withInput(\`Từ chối \${item.code}. Lý do được gửi cho \${item.requester}.\`, {
        title: 'Từ chối đề nghị',
        label: 'Lý do từ chối',
        required: true,
        maxlength: 200,
        yesTitle: 'Từ chối',
        noTitle: 'Không',
        yesButtonColor: 'warning',
      });
    await confirm.confirm(\`Duyệt \${item.code}: \${item.title}?\`, {
      title: 'Duyệt đề nghị',
      yesTitle: 'Duyệt',
      noTitle: 'Không',
    });
    return undefined;
  }

  /** Decides, then opens the next request of the list as it is filtered now. */
  async function decide(action: 'approve' | 'reject') {
    let reason: string | undefined;
    try {
      reason = await ask(action);
    } catch {
      return;
    }
    setPending(true);
    try {
      const next = inbox?.nextOf(item.id);
      onChange(await approvals[action]({ id: item.id, reason }));
      notify.success((action === 'approve' ? 'Đã duyệt ' : 'Đã từ chối ') + item.code + '.');
      inbox?.refresh();
      go(href(next ? ['approval', next] : ['approval']));
    } catch (error) {
      notify.error(apiErrorMessage(error));
    } finally {
      setPending(false);
    }
  }

  const blocked = pending || busy;
  return (
    <article className="sd-pattern-approval__request" aria-label={'Đề nghị ' + item.code} aria-busy={busy}>
      <header className="sd-pattern-approval__header">
        <div className="sd-pattern-two-lines">
          {/* On a phone the request takes the place of the list. */}
          <SdHref className="sd-pattern-approval__back sd-pattern-link" url={href(['approval'])}>
            <SdIcon name="arrow_back" /> Danh sách
          </SdHref>
          <div className="sd-pattern-actions">
            <div className="sd-pattern-approval__title" role="heading" aria-level={2}>
              {\`\${item.code} · \${item.title}\`}
            </div>
            <SdBadge {...approvalStatusBadge(item.status)} />
          </div>
          <small>{\`\${item.requester} · \${item.department}\`}</small>
        </div>
        {item.status === 'pending' && (
          <div className="sd-pattern-actions">
            <SdPermission permission="PATTERN_APPROVAL_U_REJECT">
              <SdButton
                title="Từ chối"
                prefixIcon="close"
                type="light"
                color="warning"
                autoId="approval-reject"
                disabled={blocked}
                onClick={() => void decide('reject')}
              />
            </SdPermission>
            <SdPermission permission="PATTERN_APPROVAL_U_APPROVE">
              <SdButton
                title="Duyệt"
                prefixIcon="check"
                type="fill"
                color="success"
                autoId="approval-approve"
                disabled={blocked}
                onClick={() => void decide('approve')}
              />
            </SdPermission>
          </div>
        )}
      </header>
      <SdSection title="Thông tin đề nghị">
        <SdSectionItem label="Số tiền (₫)">{number(item.amount, 0)}</SdSectionItem>
        <SdSectionItem label="Ngày gửi">{datetime(item.submittedAt)}</SdSectionItem>
        <SdSectionItem label="Ghi chú">{sdEmpty(item.note)}</SdSectionItem>
        <SdSectionItem label="Lý do từ chối">{sdEmpty(item.reason)}</SdSectionItem>
      </SdSection>
    </article>
  );
}
`,"features/approval/pages/list.page.tsx":`import { useContext, useMemo, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { SdDataState } from '@sdcorejs/react/components/data-state';
import { SdSplitter, SdSplitterPanel } from '@sdcorejs/react/components/splitter';
import { SdTable, type SdTableOption, type SdTableRef } from '@sdcorejs/react/components/table';
import { SdHref } from '@sdcorejs/react/directives';
import { useSdViewport } from '@sdcorejs/react/services/viewport';
import { SdPageList, SdPageListMain } from '@sdcorejs/react/modules/layout';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { ApprovalInboxContext, type ApprovalInbox } from '../components/approval-inbox.js';
import {
  APPROVAL_STATUS_OPTIONS,
  approvalStatusBadge,
  type ApprovalDto,
  type ApprovalStatus,
} from '../services/approval.model.js';
import { ApprovalService } from '../services/approval.service.js';

/** Fields and handles that use the arrow keys themselves. */
const OWN_KEYS = 'input, textarea, select, [contenteditable="true"], [role="separator"]';

/** The code of a request. The style sheet gives the row of the open one its color. */
function RequestLink({ item }: { item: ApprovalDto }) {
  const { href } = usePatternRouter();
  const open = useContext(ApprovalInboxContext)?.selectedId === item.id;
  return (
    <SdHref
      className="sd-pattern-link"
      url={href(['approval', item.id])}
      aria-current={open ? 'true' : undefined}
    >
      {item.code}
    </SdHref>
  );
}

export interface ListPageProps {
  /** The panel of the open request. */
  child: ReactNode;
  selectedId: string | null;
}

/**
 * The inbox for approvals: the list at the start, the open request beside it. ↑ and ↓ move through the list. After a
 * decision the next request opens, and the list keeps its filters.
 */
export default function ListPage({ child, selectedId }: ListPageProps) {
  const approvals = useApiService(ApprovalService);
  const { href, go } = usePatternRouter();
  const table = useRef<SdTableRef<ApprovalDto>>(null);

  const inbox = useMemo<ApprovalInbox>(
    () => ({
      selectedId,
      nextOf(id) {
        const rows = table.current?.dataItems ?? [];
        const index = rows.findIndex((row) => row.id === id);
        if (index < 0) return rows[0]?.id ?? null;
        return (rows[index + 1] ?? rows[index - 1])?.id ?? null;
      },
      refresh: () => table.current?.reload(),
    }),
    [selectedId],
  );

  const option = useMemo<SdTableOption<ApprovalDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items: (_, req) => approvals.list(req),
      filter: {
        search: {
          containFields: ['code', 'title', 'requester'],
          placeholder: 'Tìm theo mã, nội dung, người đề nghị',
        },
      },
      paginate: { pageSize: 20, pages: [20, 50] },
      columns: [
        {
          field: 'code',
          title: 'Mã',
          type: 'string',
          width: '96px',
          cell: { templateRef: ({ item }) => <RequestLink item={item} /> },
        },
        { field: 'title', title: 'Nội dung', type: 'string', minWidth: '140px' },
        { field: 'amount', title: 'Số tiền (₫)', type: 'number', width: '120px' },
        {
          field: 'status',
          title: 'Trạng thái',
          type: 'values',
          width: '152px',
          option: { items: APPROVAL_STATUS_OPTIONS, valueField: 'id', displayField: 'name' },
          useBadge: (status) => approvalStatusBadge(status as ApprovalStatus),
          // The inbox opens with the requests that wait. Another filter shows the decided ones.
          filter: { default: 'pending' },
        },
      ],
    }),
    [approvals],
  );

  // A phone has no arrow keys.
  const { isMobile } = useSdViewport();

  function move(event: KeyboardEvent<HTMLElement>) {
    const { key, target } = event;
    if ((key !== 'ArrowDown' && key !== 'ArrowUp') || !(target instanceof Element)) return;
    // Menus and dialogs lie outside the page and have arrow keys of their own.
    if (!event.currentTarget.contains(target) || target.closest(OWN_KEYS)) return;
    const rows = table.current?.dataItems ?? [];
    const index = rows.findIndex(({ id }) => id === selectedId);
    const next = rows[index < 0 ? 0 : index + (key === 'ArrowDown' ? 1 : -1)];
    if (!rows.length) return;
    event.preventDefault();
    if (next) go(href(['approval', next.id]));
  }

  return (
    <SdPageList
      title="Phê duyệt"
      description={'Đề nghị thanh toán chờ xử lý.' + (isMobile ? '' : ' Dùng ↑ ↓ để chuyển mục.')}
      detail="none"
    >
      <SdPageListMain>
        <ApprovalInboxContext value={inbox}>
          <div className="sd-pattern-approval" data-open={child ? '' : undefined} onKeyDown={move}>
            <SdSplitter storageKey="sd-pattern.approval.splitter">
              {/* The list has a width in pixels. The request gets the rest. */}
              <SdSplitterPanel
                panelId="list"
                size={520}
                unit="px"
                minSize={360}
                maxSize={760}
                aria-label="Danh sách đề nghị"
              >
                <div className="sd-pattern-approval__list">
                  <SdTable ref={table} autoId="approval-list" option={option} />
                </div>
              </SdSplitterPanel>
              <SdSplitterPanel panelId="detail" size={1} aria-label="Chi tiết đề nghị">
                <div className="sd-pattern-approval__detail">
                  {child ?? (
                    <SdDataState
                      state="empty"
                      icon="inbox"
                      title="Chọn một mục"
                      message="Chọn một đề nghị bên trái để xem chi tiết và xử lý."
                    />
                  )}
                </div>
              </SdSplitterPanel>
            </SdSplitter>
          </div>
        </ApprovalInboxContext>
      </SdPageListMain>
    </SdPageList>
  );
}
`,"features/approval/routes.tsx":`import { lazy } from 'react';
import type { PatternRoute } from '../../core/routing/pattern-route.js';
import { ApprovalPanel } from './components/approval-panel.js';

const ListPage = lazy(() => import('./pages/list.page.js'));

/** The detail has an address of its own and shows beside the list. */
export const routes: readonly PatternRoute[] = [
  {
    path: '',
    permission: 'PATTERN_APPROVAL_R_LIST',
    render: ({ child, openParams }) => <ListPage child={child} selectedId={openParams?.['id'] ?? null} />,
    children: [
      {
        path: ':id',
        permission: 'PATTERN_APPROVAL_R_DETAIL',
        // One panel for all requests: moving to the next one does not start it again.
        render: ({ params: { id = '' } }) => <ApprovalPanel id={id} />,
      },
    ],
  },
];
`,"features/approval/services/approval.model.ts":`import type { SdBadgeData } from '@sdcorejs/react/components/badge';
import type { PagingReq, PagingRes } from '@sdcorejs/utils/models';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export const APPROVAL_STATUS_OPTIONS = [
  { id: 'pending', name: 'Chờ duyệt', color: 'warning' },
  { id: 'approved', name: 'Đã duyệt', color: 'success' },
  { id: 'rejected', name: 'Bị từ chối', color: 'error' },
] satisfies { id: ApprovalStatus; name: string; color: SdBadgeData['color'] }[];

/** A payment request that waits for a decision. */
export interface ApprovalDto {
  readonly id: string;
  readonly code: string;
  readonly title: string;
  readonly requester: string;
  readonly department: string;
  /** Requested amount (₫). */
  readonly amount: number;
  readonly submittedAt: string;
  readonly status: ApprovalStatus;
  readonly reason: string | null;
  readonly note: string | null;
}

export type ApprovalListReq = PagingReq<ApprovalDto>;
export type ApprovalListRes = PagingRes<ApprovalDto>;

export interface ApprovalDecisionReq {
  readonly id: string;
  readonly reason?: string;
}

export function approvalStatusBadge(status: ApprovalStatus): SdBadgeData {
  const option = APPROVAL_STATUS_OPTIONS.find((item) => item.id === status);
  return { type: 'round', title: option?.name ?? status, color: option?.color };
}
`,"features/approval/services/approval.service.ts":`import { BaseApiService } from '../../../services/base-api.service.js';
import type { ApprovalDecisionReq, ApprovalDto, ApprovalListReq, ApprovalListRes } from './approval.model.js';

export class ApprovalService extends BaseApiService {
  list(req: ApprovalListReq): Promise<ApprovalListRes> {
    return this.read<ApprovalListRes>(this.apiUrl('approvals'), { params: this.buildPagingReq(req) });
  }

  detail(id: string, option?: { signal?: AbortSignal; timeout?: number }): Promise<ApprovalDto> {
    return this.read<ApprovalDto>(this.apiUrl('approvals', id), option);
  }

  approve({ id }: ApprovalDecisionReq): Promise<ApprovalDto> {
    return this.api.post<ApprovalDto>(this.apiUrl('approvals', id, 'approve'), {});
  }

  reject({ id, reason }: ApprovalDecisionReq): Promise<ApprovalDto> {
    return this.api.post<ApprovalDto>(this.apiUrl('approvals', id, 'reject'), { reason });
  }
}
`,"features/category/components/category-form.tsx":`import { SdSection } from '@sdcorejs/react/components/section';
import { SdView } from '@sdcorejs/react/components/view';
import { SdInput } from '@sdcorejs/react/forms/input';
import { SdSwitch } from '@sdcorejs/react/forms/switch';
import type { RecordForm } from '../../../utils/use-record-form.js';
import type { CategoryDto, CategorySaveReq } from '../services/category.model.js';

export interface CategoryFormValue {
  readonly code: string;
  readonly name: string;
  readonly active: boolean;
}

export const EMPTY_CATEGORY: CategoryFormValue = { code: '', name: '', active: true };

export const categoryFormValue = ({ code, name, status }: CategoryDto): CategoryFormValue => ({
  code,
  name,
  active: status === 'active',
});

/** The drawer knows the parent. It cannot be changed in the form. */
export const categorySaveReq = (
  { code, name, active }: CategoryFormValue,
  parentId: string | null,
): CategorySaveReq => ({ code, name, parentId, status: active ? 'active' : 'inactive' });

export interface CategoryFormProps {
  record: RecordForm<CategoryFormValue>;
  parentName?: string | null;
  /** The code cannot change after the category is created. */
  editing?: boolean;
}

/** The form of a category, for the drawers that create and update. */
export function CategoryForm({ record, parentName, editing = false }: CategoryFormProps) {
  const { form, draft, errors, host } = record;
  const { value, patch } = draft;
  return (
    <div ref={host}>
      <SdSection title="Thông tin chung">
        <div className="sd-pattern-fields">
          <SdView label="Danh mục cha" display={parentName} />
          <SdInput
            form={form}
            name="code"
            label="Mã danh mục"
            autoId="category-code"
            model={value.code}
            onModelChange={(code) => patch({ code: code ?? '' })}
            inlineError={errors['code']}
            disabled={editing}
            maxlength={30}
            required
          />
          <SdInput
            form={form}
            name="name"
            label="Tên danh mục"
            autoId="category-name"
            model={value.name}
            onModelChange={(name) => patch({ name: name ?? '' })}
            inlineError={errors['name']}
            maxlength={100}
            required
          />
          <SdSwitch
            form={form}
            name="active"
            label="Đang dùng"
            model={value.active}
            onModelChange={(active) => patch({ active: !!active })}
          />
        </div>
      </SdSection>
    </div>
  );
}
`,"features/category/components/create-drawer.tsx":`import { SdButton } from '@sdcorejs/react/components/button';
import { SdSideDrawer } from '@sdcorejs/react/components/side-drawer';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { useApiService } from '../../../core/pattern-runtime.js';
import { useFormDrawer } from '../../../utils/use-form-drawer.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import type { CategoryDto } from '../services/category.model.js';
import { CategoryService } from '../services/category.service.js';
import { CategoryForm, categorySaveReq, EMPTY_CATEGORY } from './category-form.js';

export interface CreateDrawerProps {
  /** The category to add one below. Null adds one at the top. */
  parent: Pick<CategoryDto, 'id' | 'name'> | null;
  onClosed: () => void;
}

export function CreateDrawer({ parent, onClosed }: CreateDrawerProps) {
  const categories = useApiService(CategoryService);
  const notify = useSdNotify();
  const record = useRecordForm({
    id: 'category-create',
    initial: EMPTY_CATEGORY,
    save: (value) => categories.create(categorySaveReq(value, parent?.id ?? null)),
    onSaved(category) {
      notify.success(\`Đã tạo danh mục \${category.name}.\`);
      close();
    },
  });
  const { drawer, close } = useFormDrawer({ dirty: record.draft.dirty, saving: record.saving });
  return (
    <SdSideDrawer
      {...drawer}
      title={parent ? 'Thêm danh mục con của ' + parent.name : 'Tạo danh mục'}
      autoId="category-create"
      onClosed={onClosed}
      footer={
        <SdButton
          title="Tạo danh mục"
          prefixIcon="save"
          type="fill"
          color="primary"
          autoId="category-save"
          loading={record.saving}
          onClick={() => void record.submit()}
        />
      }
    >
      <CategoryForm record={record} parentName={parent?.name} />
    </SdSideDrawer>
  );
}
`,"features/category/components/update-drawer.tsx":`import { SdButton } from '@sdcorejs/react/components/button';
import { SdDataState } from '@sdcorejs/react/components/data-state';
import { SdSideDrawer } from '@sdcorejs/react/components/side-drawer';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { useApiService } from '../../../core/pattern-runtime.js';
import { RECORD_TIMEOUT } from '../../../core/routing/pattern-record.js';
import { useFormDrawer } from '../../../utils/use-form-drawer.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { useResource } from '../../../utils/use-resource.js';
import { CategoryService } from '../services/category.service.js';
import { CategoryForm, categoryFormValue, categorySaveReq, EMPTY_CATEGORY } from './category-form.js';

/** Updates a category. The drawer opens at once and reads the record itself, not the row of the table. */
export function UpdateDrawer({ id, onClosed }: { id: string; onClosed: () => void }) {
  const categories = useApiService(CategoryService);
  const notify = useSdNotify();
  const record = useRecordForm({
    id: 'category-update',
    initial: EMPTY_CATEGORY,
    save: (value) => categories.update(id, categorySaveReq(value, category?.parentId ?? null)),
    onSaved() {
      notify.success('Đã cập nhật danh mục.');
      close();
    },
  });
  const { reset } = record.draft;
  const {
    state,
    value: category,
    reload,
  } = useResource(id, async (signal) => {
    const found = await categories.detail(id, { signal, timeout: RECORD_TIMEOUT });
    reset(categoryFormValue(found));
    return found;
  });
  const parentId = category?.parentId ?? null;
  const parent = useResource(parentId, (signal) => categories.detail(parentId ?? '', { signal }));
  const { drawer, close } = useFormDrawer({ dirty: record.draft.dirty, saving: record.saving });
  return (
    <SdSideDrawer
      {...drawer}
      title={'Cập nhật danh mục' + (category ? ' ' + category.code : '')}
      autoId="category-update"
      onClosed={onClosed}
      footer={
        <SdButton
          title="Lưu"
          prefixIcon="save"
          type="fill"
          color="primary"
          autoId="category-save"
          disabled={!category}
          loading={record.saving}
          onClick={() => void record.submit()}
        />
      }
    >
      <SdDataState state={state === 'ready' ? 'success' : state} retryable onRetry={reload}>
        {category && <CategoryForm record={record} parentName={parent.value?.name} editing />}
      </SdDataState>
    </SdSideDrawer>
  );
}
`,"features/category/pages/list.page.tsx":`import { useMemo, useRef, useState } from 'react';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdTable, type SdTableOption, type SdTableRef } from '@sdcorejs/react/components/table';
import { useSdConfirm } from '@sdcorejs/react/services/confirm';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPageList } from '@sdcorejs/react/modules/layout';
import { SdPermission, useSdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { ReloadAfterChanges } from '../../../services/record-changes.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import { CreateDrawer } from '../components/create-drawer.js';
import { UpdateDrawer } from '../components/update-drawer.js';
import {
  CATEGORY_MAX_LEVEL,
  CATEGORY_STATUS_OPTIONS,
  categoryStatusBadge,
  type CategoryDto,
  type CategoryNodeDto,
  type CategoryStatus,
} from '../services/category.model.js';
import { CategoryService } from '../services/category.service.js';

/** The drawer over the tree: a new category, below \`parent\` or at the top, or the one to update. */
type CategoryDrawer =
  | { readonly type: 'create'; readonly parent: Pick<CategoryDto, 'id' | 'name'> | null }
  | { readonly type: 'update'; readonly id: string };

/**
 * Categories in a tree of three levels. The name opens the drawer that updates. Each row can get a category below it, up
 * to the third level, and can be deleted. The API refuses while there are categories below it.
 */
export default function ListPage() {
  const categories = useApiService(CategoryService);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const { hasPermission } = useSdPermission();
  const table = useRef<SdTableRef<CategoryNodeDto>>(null);
  const [drawer, setDrawer] = useState<CategoryDrawer | null>(null);
  const canCreate = hasPermission('PATTERN_CATEGORY_C_CREATE');
  const canUpdate = hasPermission('PATTERN_CATEGORY_U_UPDATE');
  const canDelete = hasPermission('PATTERN_CATEGORY_D_DELETE');

  const option = useMemo<SdTableOption<CategoryNodeDto>>(() => {
    async function remove(category: CategoryNodeDto) {
      try {
        await confirm.confirm(\`Xóa danh mục \${category.name}?\`, {
          title: 'Xóa danh mục',
          yesTitle: 'Xóa',
          noTitle: 'Không xóa',
          yesButtonColor: 'error',
        });
      } catch {
        return;
      }
      try {
        await categories.delete(category.id);
        notify.success(\`Đã xóa danh mục \${category.name}.\`);
      } catch (error) {
        notify.error(apiErrorMessage(error, 'Không xóa được danh mục.'));
      }
    }
    return {
      type: 'local',
      rowKey: 'id',
      items: () => categories.tree(),
      // Three levels are few enough to show them all. A new category shows below its parent at once.
      tree: {
        loadType: 'static',
        childrenKey: 'children',
        maxDepth: CATEGORY_MAX_LEVEL,
        defaultExpanded: true,
      },
      filter: {
        search: { containFields: ['code', 'name'], placeholder: 'Tìm theo mã hoặc tên danh mục' },
      },
      paginate: { pageSize: 50 },
      columns: [
        {
          field: 'name',
          title: 'Tên danh mục',
          type: 'string',
          minWidth: '260px',
          cell: {
            templateRef: ({ item }) =>
              canUpdate ? (
                <button
                  type="button"
                  className="sd-pattern-link"
                  onClick={() => setDrawer({ type: 'update', id: item.id })}
                >
                  {item.name}
                </button>
              ) : (
                item.name
              ),
          },
        },
        { field: 'code', title: 'Mã', type: 'string', width: '160px' },
        { field: 'productCount', title: 'Số sản phẩm', type: 'number', width: '140px' },
        {
          field: 'status',
          title: 'Trạng thái',
          type: 'values',
          width: '150px',
          option: { items: CATEGORY_STATUS_OPTIONS, valueField: 'id', displayField: 'name' },
          useBadge: (status) => categoryStatusBadge(status as CategoryStatus),
        },
      ],
      command: {
        commands: [
          {
            title: 'Thêm danh mục con',
            icon: 'add',
            hidden: ({ level }) => !canCreate || level >= CATEGORY_MAX_LEVEL,
            click: (parent) => setDrawer({ type: 'create', parent }),
          },
          {
            title: 'Xóa',
            icon: 'delete',
            color: 'error',
            hidden: !canDelete,
            click: (category) => void remove(category),
          },
        ],
      },
    };
  }, [categories, confirm, notify, canCreate, canUpdate, canDelete]);

  const close = () => setDrawer(null);
  return (
    <>
      <SdPageList
        title="Danh mục"
        description="Danh mục sản phẩm ba cấp."
        headerRight={
          <SdPermission permission="PATTERN_CATEGORY_C_CREATE">
            <SdButton
              title="Tạo danh mục"
              prefixIcon="add"
              type="fill"
              color="primary"
              autoId="category-create"
              onClick={() => setDrawer({ type: 'create', parent: null })}
            />
          </SdPermission>
        }
      >
        {/* The tree reads again after a save, once the drawer is gone. */}
        <ReloadAfterChanges changes={categories.changes} table={table} waits={!!drawer} />
        <SdTable ref={table} autoId="categories" option={option} />
      </SdPageList>
      {drawer?.type === 'create' && <CreateDrawer parent={drawer.parent} onClosed={close} />}
      {drawer?.type === 'update' && <UpdateDrawer id={drawer.id} onClosed={close} />}
    </>
  );
}
`,"features/category/routes.tsx":`import { lazy } from 'react';
import type { PatternRoute } from '../../core/routing/pattern-route.js';

const ListPage = lazy(() => import('./pages/list.page.js'));

/** Create and update open in a drawer over the tree, without an address of their own. */
export const routes: readonly PatternRoute[] = [
  { path: '', permission: 'PATTERN_CATEGORY_R_LIST', render: () => <ListPage /> },
];
`,"features/category/services/category.model.ts":`import type { SdBadgeData } from '@sdcorejs/react/components/badge';

export type CategoryStatus = 'active' | 'inactive';

export const CATEGORY_STATUS_OPTIONS = [
  { id: 'active', name: 'Đang dùng', color: 'success' },
  { id: 'inactive', name: 'Ngừng dùng', color: 'secondary' },
] satisfies { id: CategoryStatus; name: string; color: SdBadgeData['color'] }[];

/** Categories have at most three levels. */
export const CATEGORY_MAX_LEVEL = 3;

export interface CategoryDto {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly parentId: string | null;
  readonly status: CategoryStatus;
}

/** A node of the tree for the table. */
export interface CategoryNodeDto extends CategoryDto {
  /** 1 is the top level. */
  readonly level: number;
  readonly productCount: number;
  readonly children: readonly CategoryNodeDto[];
}

export interface CategorySaveReq {
  readonly code: string;
  readonly name: string;
  readonly parentId: string | null;
  readonly status: CategoryStatus;
}

export function categoryStatusBadge(status: CategoryStatus): SdBadgeData {
  const option = CATEGORY_STATUS_OPTIONS.find((item) => item.id === status);
  return { type: 'round', title: option?.name ?? status, color: option?.color };
}
`,"features/category/services/category.service.ts":`import { BaseApiService } from '../../../services/base-api.service.js';
import { RecordChanges } from '../../../services/record-changes.js';
import type { CategoryDto, CategoryNodeDto, CategorySaveReq } from './category.model.js';

export class CategoryService extends BaseApiService {
  /** Counts the saved and deleted records: the list reads again only after a change. */
  readonly changes = new RecordChanges();

  /** All categories, the ones without a parent first. */
  tree(): Promise<CategoryNodeDto[]> {
    return this.read<CategoryNodeDto[]>(this.apiUrl('categories', 'tree'));
  }

  detail(id: string, option?: { signal?: AbortSignal; timeout?: number }): Promise<CategoryDto> {
    return this.read<CategoryDto>(this.apiUrl('categories', id), option);
  }

  create(req: CategorySaveReq): Promise<CategoryDto> {
    return this.#change(this.api.post<CategoryDto>(this.apiUrl('categories'), req));
  }

  update(id: string, req: CategorySaveReq): Promise<CategoryDto> {
    return this.#change(this.api.put<CategoryDto>(this.apiUrl('categories', id), req));
  }

  delete(id: string): Promise<void> {
    return this.#change(this.api.delete<void>(this.apiUrl('categories', id)));
  }

  async #change<T>(request: Promise<T>): Promise<T> {
    const answer = await request;
    this.changes.add();
    return answer;
  }
}
`,"features/customer/components/activity-view.tsx":`import { useMemo } from 'react';
import { SdDataState } from '@sdcorejs/react/components/data-state';
import { SdSection } from '@sdcorejs/react/components/section';
import { SdTimeline, type SdTimelineItem } from '@sdcorejs/react/components/timeline';
import { useApiService } from '../../../core/pattern-runtime.js';
import { useResource } from '../../../utils/use-resource.js';
import type { CustomerRelationProps } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';

/** The history of a customer in a timeline. */
export function ActivityView({ customerId, version = 0 }: CustomerRelationProps) {
  const customers = useApiService(CustomerService);
  const { state, value, reload } = useResource(\`\${customerId}:\${version}\`, (signal) =>
    customers.activities(customerId, undefined, { signal }),
  );
  const items = useMemo<SdTimelineItem[]>(
    () =>
      (value?.items ?? []).map(({ id, date, category, title }) => ({
        id,
        at: date,
        icon: 'history',
        source: category,
        content: { layout: 'event', data: { title } },
      })),
    [value],
  );
  const failed = state === 'error';
  return (
    <SdSection title="Hoạt động">
      <SdDataState
        state={state !== 'ready' ? state : items.length ? 'success' : 'empty'}
        compact
        retryable={failed}
        title={failed ? 'Không tải được hoạt động' : undefined}
        message={failed ? 'Các phần khác của hồ sơ vẫn dùng được.' : undefined}
        onRetry={reload}
      >
        <div className="sd-pattern-fields">
          <SdTimeline autoId="customer-activity" ariaLabel="Hoạt động của khách hàng" items={items} />
        </div>
      </SdDataState>
    </SdSection>
  );
}
`,"features/customer/components/create-drawer.tsx":`import { SdButton } from '@sdcorejs/react/components/button';
import { SdSideDrawer } from '@sdcorejs/react/components/side-drawer';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { useApiService } from '../../../core/pattern-runtime.js';
import { useFormDrawer } from '../../../utils/use-form-drawer.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { CustomerService } from '../services/customer.service.js';
import { CustomerForm, customerSaveReq, EMPTY_CUSTOMER } from './customer-form.js';

/**
 * Creates a customer in a drawer over the list. The API answers a used email on its field. A save closes the drawer, and
 * the list reads again.
 */
export function CreateDrawer({ onClosed }: { onClosed: () => void }) {
  const customers = useApiService(CustomerService);
  const notify = useSdNotify();
  const record = useRecordForm({
    id: 'customer-create',
    initial: EMPTY_CUSTOMER,
    save: (value) => customers.create(customerSaveReq(value)),
    onSaved(customer) {
      notify.success(\`Đã tạo khách hàng \${customer.code}.\`);
      close();
    },
  });
  const { drawer, close } = useFormDrawer({ dirty: record.draft.dirty, saving: record.saving });
  return (
    <SdSideDrawer
      {...drawer}
      title="Tạo khách hàng"
      width="600px"
      autoId="customer-create"
      onClosed={onClosed}
      footer={
        <SdButton
          title="Tạo khách hàng"
          prefixIcon="save"
          type="fill"
          color="primary"
          autoId="customer-save"
          loading={record.saving}
          onClick={() => void record.submit()}
        />
      }
    >
      <CustomerForm record={record} />
    </SdSideDrawer>
  );
}
`,"features/customer/components/customer-form.tsx":`import type { ReactNode } from 'react';
import { SdInform } from '@sdcorejs/react/components/inform';
import { SdSection } from '@sdcorejs/react/components/section';
import { SdInput } from '@sdcorejs/react/forms/input';
import { SdSwitch } from '@sdcorejs/react/forms/switch';
import { SdTextarea } from '@sdcorejs/react/forms/textarea';
import type { RecordForm } from '../../../utils/use-record-form.js';
import type { CustomerDto, CustomerSaveReq, CustomerType } from '../services/customer.model.js';
import { CustomerTypeSelect } from './customer-type-select.js';

/** What the form shows. VIP and active are switches here, and text in the request. */
export interface CustomerFormValue {
  readonly name: string;
  readonly type: CustomerType;
  readonly taxCode: string;
  readonly vip: boolean;
  readonly email: string;
  readonly phone: string;
  readonly address: string;
  readonly active: boolean;
  readonly note: string;
}

export const EMPTY_CUSTOMER: CustomerFormValue = {
  name: '',
  type: 'individual',
  taxCode: '',
  vip: false,
  email: '',
  phone: '',
  address: '',
  active: true,
  note: '',
};

export const customerFormValue = (customer: CustomerDto): CustomerFormValue => ({
  name: customer.name,
  type: customer.type,
  taxCode: customer.taxCode ?? '',
  vip: customer.tier === 'vip',
  email: customer.email,
  phone: customer.phone,
  address: customer.address,
  active: customer.status === 'active',
  note: customer.note ?? '',
});

export const customerSaveReq = ({
  vip,
  active,
  taxCode,
  note,
  ...value
}: CustomerFormValue): CustomerSaveReq => ({
  ...value,
  tier: vip ? 'vip' : 'standard',
  status: active ? 'active' : 'inactive',
  // Only a business has a tax code.
  taxCode: value.type === 'business' ? taxCode : null,
  note: note || null,
});

interface GroupProps {
  title: string;
  /** Shown while a field of the group stops the save. */
  warning?: string;
  autoId?: string;
  children: ReactNode;
}
function Group({ title, warning, autoId, children }: GroupProps) {
  return (
    <SdSection title={title}>
      <div className="sd-pattern-fields">
        {warning && <SdInform warning description={warning} autoId={autoId} />}
        {children}
      </div>
    </SdSection>
  );
}

/** The customer form in three groups, for the drawers that create and update. */
export function CustomerForm({ record }: { record: RecordForm<CustomerFormValue> }) {
  const { form, draft, errors, wrong, host } = record;
  const { value, patch } = draft;
  const stops = (...fields: (keyof CustomerFormValue)[]) => fields.some((field) => wrong.includes(field));
  return (
    <div ref={host} className="sd-pattern-stack">
      <Group
        title="Thông tin chung"
        warning={stops('name', 'type', 'taxCode', 'vip') ? 'Kiểm tra tên và loại khách hàng.' : undefined}
        autoId="customer-general-warning"
      >
        <SdInput
          form={form}
          name="name"
          label="Tên khách hàng"
          autoId="customer-name"
          model={value.name}
          onModelChange={(name) => patch({ name: name ?? '' })}
          inlineError={errors['name']}
          maxlength={120}
          required
        />
        <CustomerTypeSelect form={form} model={value.type} onModelChange={(type) => patch({ type })} />
        {value.type === 'business' && (
          <SdInput
            form={form}
            name="taxCode"
            label="Mã số thuế"
            autoId="customer-tax-code"
            model={value.taxCode}
            onModelChange={(taxCode) => patch({ taxCode: taxCode ?? '' })}
            inlineError={errors['taxCode']}
            maxlength={14}
            required
          />
        )}
        <SdSwitch
          form={form}
          name="vip"
          label="Khách VIP"
          model={value.vip}
          onModelChange={(vip) => patch({ vip: !!vip })}
        />
      </Group>
      <Group
        title="Liên hệ"
        warning={stops('email', 'phone', 'address') ? 'Kiểm tra email và số điện thoại.' : undefined}
        autoId="customer-contact-warning"
      >
        <SdInput
          form={form}
          name="email"
          label="Email"
          autoId="customer-email"
          model={value.email}
          onModelChange={(email) => patch({ email: email ?? '' })}
          inlineError={errors['email']}
          pattern="EMAIL"
          required
        />
        <SdInput
          form={form}
          name="phone"
          label="Điện thoại"
          autoId="customer-phone"
          model={value.phone}
          onModelChange={(phone) => patch({ phone: phone ?? '' })}
          inlineError={errors['phone']}
          maxlength={15}
          required
        />
        <SdInput
          form={form}
          name="address"
          label="Địa chỉ"
          autoId="customer-address"
          model={value.address}
          onModelChange={(address) => patch({ address: address ?? '' })}
          maxlength={200}
        />
      </Group>
      <Group title="Khác">
        <SdSwitch
          form={form}
          name="active"
          label="Đang hoạt động"
          model={value.active}
          onModelChange={(active) => patch({ active: !!active })}
        />
        <SdTextarea
          form={form}
          name="note"
          label="Ghi chú"
          model={value.note}
          onModelChange={(note) => patch({ note: note ?? '' })}
          maxlength={500}
        />
      </Group>
    </div>
  );
}
`,"features/customer/components/customer-record.tsx":`import type { ReactNode } from 'react';
import { useApiService } from '../../../core/pattern-runtime.js';
import { PatternRecord, RECORD_TIMEOUT, recordOf } from '../../../core/routing/pattern-record.js';
import type { CustomerDto } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';

export interface CustomerRecordProps {
  id: string;
  /** \`onSaved\` takes the record that a save returned, so the page shows it without another request. */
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
`,"features/customer/components/customer-relation.tsx":`import { useEffect, useState } from 'react';
import type { PagingRes } from '@sdcorejs/utils/models';
import { SdBadge, type SdBadgeData } from '@sdcorejs/react/components/badge';
import { SdSectionItem } from '@sdcorejs/react/components/section';
import { SdHref } from '@sdcorejs/react/directives';
import { useSdFormat } from '@sdcorejs/react/pipes';
import { SdIcon } from '@sdcorejs/react/modules/icon';
import { useSdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { RelationCard } from '../../../core/relation-card/relation-card.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { useResource, type Resource } from '../../../utils/use-resource.js';
import { orderStatusBadge } from '../../order/services/order.model.js';
import {
  debtStatusBadge,
  type CustomerDocumentDto,
  type CustomerRelationProps,
} from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';
import { DocumentPreview } from './document-preview.js';

const RELATIONS = {
  orders: { title: 'Đơn hàng gần đây', empty: 'Khách hàng chưa có đơn hàng.' },
  debts: { title: 'Công nợ', empty: 'Khách hàng không có công nợ.' },
  documents: { title: 'Tài liệu', empty: 'Khách hàng chưa có tài liệu.' },
  activity: { title: 'Hoạt động', empty: 'Khách hàng chưa có hoạt động.' },
} as const;

export type CustomerRelationKind = keyof typeof RELATIONS;

interface RelationRow {
  id: string;
  title: string;
  date: string;
  datePrefix?: string;
  amount?: number;
  orderId?: string;
  badge?: SdBadgeData;
  document?: CustomerDocumentDto;
  category?: string;
  icon?: { name: string; color?: 'error' | 'success' | 'info' };
}

const fileSize = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const MEGABYTE = 1024 * 1024;

function fileIcon(extension: string): RelationRow['icon'] {
  if (extension === 'PDF') return { name: 'picture_as_pdf', color: 'error' };
  if (['XLS', 'XLSX', 'CSV'].includes(extension)) return { name: 'table_chart', color: 'success' };
  return { name: 'description', color: 'info' };
}
function documentRow(document: CustomerDocumentDto): RelationRow {
  const extension = document.name.split('.').pop()?.toUpperCase() ?? '';
  const size =
    document.size >= MEGABYTE
      ? fileSize.format(document.size / MEGABYTE) + ' MB'
      : fileSize.format(document.size / 1024) + ' KB';
  return {
    id: document.id,
    title: document.name,
    date: document.uploadedAt,
    document,
    category: [extension, size].filter(Boolean).join(' · '),
    icon: fileIcon(extension),
  };
}

const rows = async <T,>(
  page: Promise<PagingRes<T>>,
  row: (item: T) => RelationRow,
): Promise<PagingRes<RelationRow>> => {
  const { items, total } = await page;
  return { items: items.map(row), total };
};

function readRelation(
  customers: CustomerService,
  kind: CustomerRelationKind,
  id: string,
  limit: number | undefined,
  signal: AbortSignal,
): Promise<PagingRes<RelationRow>> {
  switch (kind) {
    case 'orders':
      return rows(customers.orders(id, limit, { signal }), (order) => ({
        id: order.id,
        title: order.code,
        date: order.createdAt,
        orderId: order.id,
        amount: order.total,
        badge: orderStatusBadge(order.status),
      }));
    case 'debts':
      return rows(customers.debts(id, limit, { signal }), (debt) => ({
        id: debt.id,
        title: debt.orderCode,
        date: debt.dueDate,
        datePrefix: 'Hạn ',
        orderId: debt.orderId,
        amount: debt.amount,
        badge: debtStatusBadge(debt),
      }));
    case 'documents':
      return rows(customers.documents(id, limit, { signal }), documentRow);
    case 'activity':
      return rows(customers.activities(id, limit, { signal }), (event) => ({
        id: event.id,
        title: event.title,
        date: event.date,
        category: event.category,
        icon: { name: 'history' },
      }));
  }
}

export interface CustomerRelationCardProps extends CustomerRelationProps {
  kind: CustomerRelationKind;
  /** How many records to show. Null shows them all. */
  limit?: number | null;
  title?: string;
  autoId?: string;
  sectionId?: string;
  /** Address of all records of this kind. */
  more?: string;
  /** Debts past their date. The badge counts these. */
  overdueCount?: number;
  onStateChange?: (kind: CustomerRelationKind, state: Resource<unknown>['state']) => void;
}

/** The newest orders, debts, documents or events of a customer. Each card loads and fails for itself. */
export function CustomerRelation({
  customerId,
  version = 0,
  kind,
  limit = 5,
  title = RELATIONS[kind].title,
  autoId = 'customer-360-card-' + kind,
  sectionId,
  more,
  overdueCount = 0,
  onStateChange,
}: CustomerRelationCardProps) {
  const customers = useApiService(CustomerService);
  const { hasPermission } = useSdPermission();
  const { href } = usePatternRouter();
  const { date, number } = useSdFormat();
  const [shown, setShown] = useState<CustomerDocumentDto | null>(null);
  const { state, value, reload } = useResource([customerId, kind, limit, version].join(':'), (signal) =>
    readRelation(customers, kind, customerId, limit ?? undefined, signal),
  );
  useEffect(() => onStateChange?.(kind, state), [onStateChange, kind, state]);
  const canOpenOrder = hasPermission('PATTERN_ORDER_R_DETAIL');
  const page = state === 'ready' ? value : undefined;
  return (
    <>
      <RelationCard
        title={title}
        sectionId={sectionId}
        autoId={autoId}
        total={page?.total}
        totalLabel={overdueCount ? overdueCount + ' quá hạn' : null}
        totalColor={overdueCount ? 'error' : 'primary'}
        empty={!page?.items.length}
        emptyText={RELATIONS[kind].empty}
        state={state}
        more={more}
        onRetry={reload}
      >
        {page?.items.map((row) => (
          <SdSectionItem
            key={row.id}
            labelWidth="auto"
            itemLeft={
              <div className="sd-pattern-identity">
                {row.icon && (
                  <span className="sd-pattern-identity__icon" data-color={row.icon.color} aria-hidden="true">
                    <SdIcon name={row.icon.name} size="18px" />
                  </span>
                )}
                <div className="sd-pattern-two-lines">
                  {row.orderId && canOpenOrder ? (
                    <SdHref className="sd-pattern-link" url={href(['order', row.orderId, 'detail'])}>
                      {row.title}
                    </SdHref>
                  ) : row.document ? (
                    <button
                      type="button"
                      className="sd-pattern-link"
                      data-quiet=""
                      onClick={() => setShown(row.document!)}
                    >
                      {row.title}
                    </button>
                  ) : (
                    <span>{row.title}</span>
                  )}
                  <small>{row.category ?? (row.datePrefix ?? '') + date(row.date)}</small>
                </div>
              </div>
            }
          >
            <span className="sd-pattern-actions">
              {row.badge && <SdBadge type="round" color={row.badge.color} title={row.badge.title} />}
              {row.amount !== undefined ? (
                <span className="sd-pattern-number">{number(row.amount, 0)}</span>
              ) : (
                !row.document && <small className="sd-pattern-number">{date(row.date, 'dd/MM')}</small>
              )}
            </span>
          </SdSectionItem>
        ))}
      </RelationCard>
      {shown && <DocumentPreview document={shown} onClosed={() => setShown(null)} />}
    </>
  );
}
`,"features/customer/components/customer-select.tsx":`import { useMemo } from 'react';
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
`,"features/customer/components/customer-type-select.tsx":`import type { SdForm } from '@sdcorejs/react/forms/models';
import { SdSelect } from '@sdcorejs/react/forms/select';
import { CUSTOMER_TYPE_OPTIONS, type CustomerType } from '../services/customer.model.js';

export interface CustomerTypeSelectProps {
  form?: SdForm;
  model: CustomerType | null | undefined;
  onModelChange: (type: CustomerType) => void;
}

export function CustomerTypeSelect({ onModelChange, ...props }: CustomerTypeSelectProps) {
  return (
    <SdSelect
      {...props}
      name="type"
      label="Loại khách hàng"
      items={CUSTOMER_TYPE_OPTIONS}
      valueField="id"
      displayField="name"
      required
      clearable={false}
      onModelChange={(type) => onModelChange(type as CustomerType)}
    />
  );
}
`,"features/customer/components/customer-view.tsx":`import { SdSection, SdSectionItem } from '@sdcorejs/react/components/section';
import { sdEmpty, useSdFormat } from '@sdcorejs/react/pipes';
import { customerTypeName, type CustomerDto } from '../services/customer.model.js';

/** The values of a customer in rows: the label at the start, the value next to it. */
export function CustomerView({ customer }: { customer: CustomerDto }) {
  const { date, number } = useSdFormat();
  return (
    <div className="sd-pattern-stack">
      <SdSection title="Thông tin chung">
        <SdSectionItem label="Mã khách hàng">{customer.code}</SdSectionItem>
        <SdSectionItem label="Tên khách hàng">{customer.name}</SdSectionItem>
        <SdSectionItem label="Loại khách hàng">
          {customerTypeName(customer.type) + (customer.tier === 'vip' ? ' · VIP' : '')}
        </SdSectionItem>
        {customer.type === 'business' && (
          <SdSectionItem label="Mã số thuế">{sdEmpty(customer.taxCode)}</SdSectionItem>
        )}
        <SdSectionItem label="Ngày tạo">{date(customer.createdAt)}</SdSectionItem>
      </SdSection>
      <SdSection title="Liên hệ">
        <SdSectionItem label="Email">{customer.email}</SdSectionItem>
        <SdSectionItem label="Điện thoại">{customer.phone}</SdSectionItem>
        <SdSectionItem label="Địa chỉ">{sdEmpty(customer.address)}</SdSectionItem>
      </SdSection>
      <SdSection title="Khác">
        <SdSectionItem label="Công nợ (₫)">{number(customer.debt, 0)}</SdSectionItem>
        <SdSectionItem label="Ghi chú">{sdEmpty(customer.note)}</SdSectionItem>
      </SdSection>
    </div>
  );
}
`,"features/customer/components/debts-view.tsx":`import { useMemo } from 'react';
import { SdTable, type SdTableOption } from '@sdcorejs/react/components/table';
import { useApiService } from '../../../core/pattern-runtime.js';
import {
  debtStatusBadge,
  type CustomerDebtDto,
  type CustomerRelationProps,
} from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';
import { OrderLink } from '../../order/components/order-link.js';

/** What a customer still owes, by order. */
export function DebtsView({ customerId }: CustomerRelationProps) {
  const customers = useApiService(CustomerService);
  const option = useMemo<SdTableOption<CustomerDebtDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items: (_, req) => customers.debts(customerId, req),
      paginate: { pageSize: 10 },
      filter: {},
      columns: [
        {
          field: 'orderCode',
          title: 'Đơn hàng',
          type: 'string',
          width: '140px',
          cell: { templateRef: ({ item }) => <OrderLink id={item.orderId} code={item.orderCode} /> },
        },
        { field: 'dueDate', title: 'Hạn thanh toán', type: 'date', width: '160px' },
        {
          field: 'status',
          title: 'Trạng thái',
          type: 'values',
          option: {
            items: [
              { id: 'OVERDUE', name: 'Quá hạn' },
              { id: 'CURRENT', name: 'Trong hạn' },
            ],
            valueField: 'id',
            displayField: 'name',
          },
          useBadge: (_, debt) => debtStatusBadge(debt),
        },
        { field: 'amount', title: 'Còn nợ (₫)', type: 'number' },
      ],
    }),
    [customers, customerId],
  );
  return <SdTable autoId="customer-debts" syncQueryParams option={option} />;
}
`,"features/customer/components/detail-drawer.tsx":`import { useState } from 'react';
import { SdBadge } from '@sdcorejs/react/components/badge';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdDataState } from '@sdcorejs/react/components/data-state';
import { SdSideDrawer } from '@sdcorejs/react/components/side-drawer';
import { useSdConfirm } from '@sdcorejs/react/services/confirm';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { RECORD_TIMEOUT } from '../../../core/routing/pattern-record.js';
import { apiErrorMessage, recordFailure } from '../../../utils/api-error.js';
import { useResource } from '../../../utils/use-resource.js';
import { customerStatusBadge, customerTypeName } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';
import { CustomerView } from './customer-view.js';

export interface DetailDrawerProps {
  id: string;
  /** The list shows the drawer that updates in place of this one, so two never lie over each other. */
  onUpdate: () => void;
  /** The list closes this drawer and opens the page of the profile. */
  onProfile: () => void;
  onClosed: () => void;
}

/**
 * The details of a customer in a drawer over the list. It opens at once and reads the record itself, not the row of the
 * table. Deleting is rare and cannot be undone: a red icon in the header, next to the close button. The footer has what
 * is used often. There is no button to close: the header has one.
 */
export function DetailDrawer({ id, onUpdate, onProfile, onClosed }: DetailDrawerProps) {
  const customers = useApiService(CustomerService);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const [open, setOpen] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const {
    state,
    value: customer,
    error,
    reload,
  } = useResource(id, (signal) => customers.detail(id, { signal, timeout: RECORD_TIMEOUT }));

  const failure = recordFailure(error);

  async function remove() {
    if (!customer) return;
    try {
      await confirm.confirm(\`Xóa khách hàng \${customer.name}? Thao tác không hoàn tác được.\`, {
        title: 'Xóa khách hàng',
        yesTitle: 'Xóa',
        noTitle: 'Không xóa',
        yesButtonColor: 'error',
      });
    } catch {
      return;
    }
    setDeleting(true);
    try {
      await customers.delete(customer.id);
      notify.success(\`Đã xóa khách hàng \${customer.name}.\`);
      setOpen(false);
    } catch (error) {
      notify.error(apiErrorMessage(error, 'Không xóa được khách hàng.'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <SdSideDrawer
      open={open}
      onOpenChange={setOpen}
      width="600px"
      autoId="customer-detail"
      title="Chi tiết khách hàng"
      headerLeft={
        customer && (
          <div className="sd-pattern-two-lines">
            <span className="sd-pattern-actions">
              <span>{\`Chi tiết khách hàng #\${customer.code}\`}</span>
              <SdBadge {...customerStatusBadge(customer.status)} />
            </span>
            <small>{\`\${customerTypeName(customer.type)} · \${customer.phone}\`}</small>
          </div>
        )
      }
      headerRight={
        <SdPermission permission="PATTERN_CUSTOMER_D_DELETE">
          <SdButton
            prefixIcon="delete"
            tooltip="Xóa khách hàng"
            type="text"
            color="error"
            autoId="customer-delete"
            disabled={!customer}
            loading={deleting}
            onClick={() => void remove()}
          />
        </SdPermission>
      }
      onClosed={onClosed}
      footer={
        <>
          <SdButton
            title="Hồ sơ 360°"
            prefixIcon="contact_page"
            type="outline"
            autoId="customer-profile"
            disabled={!customer}
            onClick={onProfile}
          />
          <SdPermission permission="PATTERN_CUSTOMER_U_UPDATE">
            <SdButton
              title="Cập nhật khách hàng"
              prefixIcon="edit"
              type="fill"
              color="primary"
              autoId="customer-update"
              disabled={!customer}
              onClick={onUpdate}
            />
          </SdPermission>
        </>
      }
    >
      <SdDataState
        state={state === 'ready' ? 'success' : state === 'error' ? failure : 'loading'}
        retryable={failure === 'error'}
        onRetry={reload}
      >
        {customer && <CustomerView customer={customer} />}
      </SdDataState>
    </SdSideDrawer>
  );
}
`,"features/customer/components/document-preview.tsx":`import { useMemo, useState } from 'react';
import { SdModal } from '@sdcorejs/react/components/modal';
import { SdPreviewPdf } from '@sdcorejs/react/components/preview';
import type { CustomerDocumentDto } from '../services/customer.model.js';

const PDF_DATA = 'data:application/pdf;base64,';

/** The mock API sends the bytes in the address. The viewer takes them without a request. */
const pdfSource = (url: string) =>
  url.startsWith(PDF_DATA)
    ? Uint8Array.from(atob(url.slice(PDF_DATA.length)), (char) => char.charCodeAt(0))
    : url;

/** Shows a document in a dialog. Render it to open it and take it away in \`onClosed\`. */
export function DocumentPreview({
  document,
  onClosed,
}: {
  document: CustomerDocumentDto;
  onClosed: () => void;
}) {
  const [open, setOpen] = useState(true);
  const source = useMemo(() => pdfSource(document.previewUrl), [document]);
  return (
    <SdModal
      open={open}
      onOpenChange={setOpen}
      title={document.name}
      width="lg"
      height="80vh"
      enableBackdropClose
      onClosed={onClosed}
    >
      <SdPreviewPdf source={source} title={document.name} />
    </SdModal>
  );
}
`,"features/customer/components/documents-view.tsx":`import { useMemo, useRef, useState } from 'react';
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
`,"features/customer/components/orders-view.tsx":`import { useMemo } from 'react';
import { SdTable, type SdTableOption } from '@sdcorejs/react/components/table';
import { useApiService } from '../../../core/pattern-runtime.js';
import {
  ORDER_STATUS_OPTIONS,
  orderStatusBadge,
  type OrderStatus,
} from '../../order/services/order.model.js';
import type { CustomerOrderDto, CustomerRelationProps } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';
import { OrderLink } from '../../order/components/order-link.js';

/** All orders of a customer. The address keeps the filters and the page. */
export function OrdersView({ customerId }: CustomerRelationProps) {
  const customers = useApiService(CustomerService);
  const option = useMemo<SdTableOption<CustomerOrderDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items: (_, req) => customers.orders(customerId, req),
      paginate: { pageSize: 10 },
      filter: { hideInlineFilter: 'auto' },
      columns: [
        {
          field: 'code',
          title: 'Mã đơn',
          type: 'string',
          width: '140px',
          cell: { templateRef: ({ item }) => <OrderLink id={item.id} code={item.code} /> },
        },
        { field: 'createdAt', title: 'Ngày tạo', type: 'date', width: '160px' },
        {
          field: 'status',
          title: 'Trạng thái',
          type: 'values',
          option: { items: ORDER_STATUS_OPTIONS, valueField: 'id', displayField: 'name' },
          useBadge: (status) => orderStatusBadge(status as OrderStatus),
        },
        { field: 'total', title: 'Tổng tiền (₫)', type: 'number' },
      ],
    }),
    [customers, customerId],
  );
  return <SdTable autoId="customer-orders" syncQueryParams option={option} />;
}
`,"features/customer/components/overview.tsx":`import { SdCard, type SdCardStatData } from '@sdcorejs/react/components/card';
import { SdSection, SdSectionItem } from '@sdcorejs/react/components/section';
import { sdTableQueryParams } from '@sdcorejs/react/components/table';
import { sdEmpty, useSdFormat } from '@sdcorejs/react/pipes';
import { useSdPermission } from '@sdcorejs/react/modules/permission';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import type { Resource } from '../../../utils/use-resource.js';
import { orderStatusBadge } from '../../order/services/order.model.js';
import type { CustomerDto, CustomerRelationProps, CustomerSummaryDto } from '../services/customer.model.js';
import { CustomerRelation } from './customer-relation.js';

const money = new Intl.NumberFormat('vi-VN', {
  notation: 'compact',
  compactDisplay: 'long',
  maximumFractionDigits: 2,
});

interface Stat {
  key: string;
  data: Pick<SdCardStatData, 'label' | 'context' | 'contextColor'> & { value: string | null | undefined };
  link?: string;
}

export interface OverviewProps extends CustomerRelationProps {
  summary: Resource<CustomerSummaryDto>;
}

/** Numbers and the newest records of a customer. Numbers and cards link to their tab. */
export function Overview({ customerId, version, summary }: OverviewProps) {
  const { hasPermission } = useSdPermission();
  const { href } = usePatternRouter();
  const { date } = useSdFormat();
  const canReadDebts = hasPermission('PATTERN_CUSTOMER_R_DEBTS');
  const tab = (name: string, query?: Record<string, string>) =>
    href(['customer', customerId, '360'], { tab: name, ...query });
  const value = summary.state === 'ready' ? summary.value : undefined;
  const last = value?.lastOrder;
  const stats: Stat[] = [
    {
      key: 'revenue',
      data: {
        label: 'Doanh số 12 tháng',
        value: value && money.format(value.revenue12m),
        context: value && value.orderCount + ' đơn',
      },
      link: tab('orders'),
    },
    {
      key: 'last-order',
      data: {
        label: 'Đơn gần nhất',
        value: last && date(last.date),
        context: last ? last.code + ' · ' + orderStatusBadge(last.status).title : undefined,
      },
      link: last && hasPermission('PATTERN_ORDER_R_DETAIL') ? href(['order', last.id, 'detail']) : undefined,
    },
    {
      key: 'owner',
      data: { label: 'Phụ trách', value: value?.owner.name, context: value?.owner.team },
    },
  ];
  if (canReadDebts)
    stats.unshift({
      key: 'debt',
      data: {
        label: 'Công nợ',
        value: value && money.format(value.debtTotal),
        context: value && money.format(value.overdueTotal) + ' quá hạn',
        contextColor: value?.overdueCount ? 'error' : 'secondary',
      },
      link: tab('debts', sdTableQueryParams('customer-debts', { columnFilter: { status: 'OVERDUE' } })),
    });
  return (
    <div className="sd-pattern-overview">
      <div className="sd-pattern-cards">
        {stats.map(({ key, data, link }) => (
          <SdCard
            key={key}
            autoId={'customer-360-stat-' + key}
            content={{ layout: 'stat', data: { ...data, value: data.value ?? null, format: 'text' } }}
            behavior={link ? 'link' : 'static'}
            link={link}
            loading={summary.state === 'loading'}
            error={summary.state === 'error'}
            onRetry={summary.reload}
          />
        ))}
      </div>
      <div className="sd-pattern-overview__relations">
        <CustomerRelation customerId={customerId} kind="orders" more={tab('orders')} />
        {canReadDebts && (
          <CustomerRelation
            customerId={customerId}
            kind="debts"
            overdueCount={value?.overdueCount}
            more={tab('debts')}
          />
        )}
        <CustomerRelation customerId={customerId} kind="documents" more={tab('documents')} />
        <CustomerRelation customerId={customerId} kind="activity" version={version} more={tab('activity')} />
      </div>
    </div>
  );
}

/** What stays the same about a customer, next to the overview. */
export function OverviewAside({ customer }: { customer: CustomerDto }) {
  const { date } = useSdFormat();
  const facts = [
    ...(customer.type === 'business' ? [['Mã số thuế', sdEmpty(customer.taxCode)]] : []),
    ['Hạng', customer.tier === 'vip' ? 'VIP' : 'Tiêu chuẩn'],
    ['Điện thoại', sdEmpty(customer.phone)],
    ['Email', sdEmpty(customer.email)],
    ['Địa chỉ', sdEmpty(customer.address)],
    ['Ngày tạo', date(customer.createdAt)],
  ];
  return (
    <div className="sd-pattern-stack sd-pattern-aside">
      <SdSection title="Thông tin chung">
        {facts.map(([label, value]) => (
          <SdSectionItem key={label} label={label!} labelWidth="96px">
            {value}
          </SdSectionItem>
        ))}
      </SdSection>
      <SdSection title="Ghi chú">
        <div className="sd-pattern-fields">{sdEmpty(customer.note)}</div>
      </SdSection>
    </div>
  );
}
`,"features/customer/components/summary-cards.tsx":`import { SdCard, SdCardGroup } from '@sdcorejs/react/components/card';
import { useSdPageList } from '@sdcorejs/react/modules/layout';
import type { CustomerCounts, CustomerSegment } from '../services/customer.model.js';

const CARDS: readonly { readonly key: 'all' | CustomerSegment; readonly label: string }[] = [
  { key: 'all', label: 'Tất cả khách hàng' },
  { key: 'individual', label: 'Cá nhân' },
  { key: 'business', label: 'Doanh nghiệp' },
  { key: 'vip', label: 'Khách VIP' },
];

export interface SummaryCardsProps {
  /** Null while they load. */
  counts: CustomerCounts | null;
  /** The group that filters the list. Null shows all customers. */
  segment: CustomerSegment | null;
  onSegmentChange: (segment: CustomerSegment | null) => void;
}

/**
 * The groups of customers above the list. Each card is a number and a filter. In a low window \`SdPageList\` makes the cards
 * small, and they stand in a row.
 */
export function SummaryCards({ counts, segment, onSegmentChange }: SummaryCardsProps) {
  const compact = useSdPageList()?.compact;
  return (
    <div className="sd-pattern-cards" data-compact={compact || undefined}>
      <SdCardGroup
        autoId="customer-segments"
        ariaLabel="Nhóm khách hàng"
        model={segment ?? 'all'}
        // A second click on the chosen card, and the first card, take the filter away.
        onModelChange={(key) =>
          onSegmentChange(key === null || key === 'all' ? null : (key as CustomerSegment))
        }
      >
        {CARDS.map(({ key, label }) => (
          <SdCard
            key={key}
            value={key}
            autoId={'customer-segment-' + key}
            loading={!counts}
            content={{ layout: 'stat', data: { label, value: counts?.[key] ?? null } }}
          />
        ))}
      </SdCardGroup>
    </div>
  );
}
`,"features/customer/components/update-drawer.tsx":`import { SdButton } from '@sdcorejs/react/components/button';
import { SdDataState } from '@sdcorejs/react/components/data-state';
import { SdSideDrawer } from '@sdcorejs/react/components/side-drawer';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { useApiService } from '../../../core/pattern-runtime.js';
import { RECORD_TIMEOUT } from '../../../core/routing/pattern-record.js';
import { useFormDrawer } from '../../../utils/use-form-drawer.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { useResource } from '../../../utils/use-resource.js';
import type { CustomerDto } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';
import { CustomerForm, customerFormValue, customerSaveReq, EMPTY_CUSTOMER } from './customer-form.js';

export interface UpdateDrawerProps {
  id: string;
  /** The record that the save returned. The page that shows the customer takes it over. */
  onSaved?: (customer: CustomerDto) => void;
  onClosed: () => void;
}

/**
 * Updates a customer in a drawer, over the list or the 360° profile. It opens at once and reads the record itself, not
 * the row of the table. The focus goes back to where the drawer was opened.
 */
export function UpdateDrawer({ id, onSaved, onClosed }: UpdateDrawerProps) {
  const customers = useApiService(CustomerService);
  const notify = useSdNotify();
  const record = useRecordForm({
    id: 'customer-update',
    initial: EMPTY_CUSTOMER,
    save: (value) => customers.update(id, customerSaveReq(value)),
    onSaved(customer) {
      notify.success('Đã cập nhật khách hàng.');
      onSaved?.(customer);
      close();
    },
  });
  const { reset } = record.draft;
  const { state, value, reload } = useResource(id, async (signal) => {
    const customer = await customers.detail(id, { signal, timeout: RECORD_TIMEOUT });
    reset(customerFormValue(customer));
    return customer;
  });
  const { drawer, close } = useFormDrawer({ dirty: record.draft.dirty, saving: record.saving });
  return (
    <SdSideDrawer
      {...drawer}
      title={'Cập nhật khách hàng' + (value ? ' #' + value.code : '')}
      width="600px"
      autoId="customer-update"
      onClosed={onClosed}
      footer={
        <SdButton
          title="Lưu"
          prefixIcon="save"
          type="fill"
          color="primary"
          autoId="customer-save"
          disabled={!value}
          loading={record.saving}
          onClick={() => void record.submit()}
        />
      }
    >
      <SdDataState state={state === 'ready' ? 'success' : state} retryable onRetry={reload}>
        {value && <CustomerForm record={record} />}
      </SdDataState>
    </SdSideDrawer>
  );
}
`,"features/customer/pages/list.page.tsx":`import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Filter } from '@sdcorejs/utils/models';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdTable, type SdTableOption, type SdTableRef } from '@sdcorejs/react/components/table';
import { SdPageList } from '@sdcorejs/react/modules/layout';
import { SdPermission, useSdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { ReloadAfterChanges } from '../../../services/record-changes.js';
import { CreateDrawer } from '../components/create-drawer.js';
import { DetailDrawer } from '../components/detail-drawer.js';
import { SummaryCards } from '../components/summary-cards.js';
import { UpdateDrawer } from '../components/update-drawer.js';
import {
  CUSTOMER_STATUS_OPTIONS,
  CUSTOMER_TYPE_OPTIONS,
  customerStatusBadge,
  type CustomerCounts,
  type CustomerDto,
  type CustomerSegment,
  type CustomerStatus,
} from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';

/** What the chosen score card asks for. */
const SEGMENT_FILTER: Readonly<Record<CustomerSegment, Filter<CustomerDto>>> = {
  individual: { field: 'type', operator: 'EQUAL', data: 'individual' },
  business: { field: 'type', operator: 'EQUAL', data: 'business' },
  vip: { field: 'tier', operator: 'EQUAL', data: 'vip' },
};

/** The drawer over the list. */
type CustomerDrawer =
  { readonly type: 'create' } | { readonly type: 'detail' | 'update'; readonly id: string };

/**
 * The list of customers. Detail, create and update open in a drawer and leave the address alone. \`child\` is the 360°
 * profile or the sheet, in the place of the list.
 */
export default function ListPage({ child }: { child: ReactNode }) {
  const customers = useApiService(CustomerService);
  const { hasPermission } = useSdPermission();
  const { href, go } = usePatternRouter();
  const table = useRef<SdTableRef<CustomerDto>>(null);
  const [segment, setSegment] = useState<CustomerSegment | null>(null);
  const [counts, setCounts] = useState<CustomerCounts | null>(null);
  const [drawer, setDrawer] = useState<CustomerDrawer | null>(null);
  const canOpenDetail = hasPermission('PATTERN_CUSTOMER_R_DETAIL');
  // The update takes the place of the detail, so the list keeps who opened the first of them.
  const opener = useRef<HTMLElement>(null);

  // The option stays the same for another group, so the table keeps its filters and its page size.
  const chosen = useRef(segment);
  useEffect(() => {
    if (chosen.current === segment) return;
    chosen.current = segment;
    table.current?.reloadFirstPage();
  }, [segment]);

  const option = useMemo<SdTableOption<CustomerDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items(_, req) {
        const filters = req.filters ?? [];
        // The numbers on the cards follow the filters of the table, without the chosen group.
        customers.counts(filters).then(setCounts, () => undefined);
        return customers.list({
          ...req,
          filters: chosen.current ? [...filters, SEGMENT_FILTER[chosen.current]] : filters,
        });
      },
      sort: { enable: true },
      filter: {
        search: {
          containFields: ['code', 'name', 'phone'],
          placeholder: 'Tìm theo mã, tên hoặc số điện thoại',
        },
      },
      columns: [
        {
          field: 'code',
          title: 'Mã khách hàng',
          type: 'string',
          width: '150px',
          sortable: true,
          cell: {
            templateRef: ({ item }) =>
              canOpenDetail ? (
                <button
                  type="button"
                  className="sd-pattern-link"
                  onClick={(event) => {
                    opener.current = event.currentTarget;
                    setDrawer({ type: 'detail', id: item.id });
                  }}
                >
                  {item.code}
                </button>
              ) : (
                item.code
              ),
          },
        },
        { field: 'name', title: 'Tên khách hàng', type: 'string', minWidth: '220px', sortable: true },
        {
          field: 'type',
          title: 'Loại',
          type: 'values',
          width: '140px',
          option: { items: CUSTOMER_TYPE_OPTIONS, valueField: 'id', displayField: 'name' },
          // The score cards filter by type. A field has one place to filter.
          filter: { disabled: true },
        },
        { field: 'phone', title: 'Điện thoại', type: 'string', width: '140px' },
        { field: 'email', title: 'Email', type: 'string', minWidth: '200px' },
        { field: 'debt', title: 'Công nợ (₫)', type: 'number', width: '150px', sortable: true },
        {
          field: 'status',
          title: 'Trạng thái',
          type: 'values',
          width: '170px',
          option: { items: CUSTOMER_STATUS_OPTIONS, valueField: 'id', displayField: 'name' },
          useBadge: (status) => customerStatusBadge(status as CustomerStatus),
        },
      ],
    }),
    [customers, canOpenDetail],
  );

  const close = () => setDrawer(null);
  return (
    <>
      <SdPageList
        title="Khách hàng"
        description="Khách cá nhân và doanh nghiệp đang giao dịch."
        child={child}
        headerRight={
          <SdPermission permission="PATTERN_CUSTOMER_C_CREATE">
            <SdButton
              title="Tạo khách hàng"
              prefixIcon="add"
              type="fill"
              color="primary"
              autoId="customer-create"
              onClick={() => setDrawer({ type: 'create' })}
            />
          </SdPermission>
        }
      >
        {/* The list reads again after a save, once the drawer is gone. */}
        <ReloadAfterChanges changes={customers.changes} table={table} waits={!!drawer} />
        <SummaryCards counts={counts} segment={segment} onSegmentChange={setSegment} />
        <SdTable ref={table} autoId="customer-list" option={option} />
      </SdPageList>
      {drawer?.type === 'create' && <CreateDrawer onClosed={close} />}
      {drawer?.type === 'detail' && (
        <DetailDrawer
          id={drawer.id}
          onUpdate={() => setDrawer({ type: 'update', id: drawer.id })}
          onProfile={() => {
            close();
            go(href(['customer', drawer.id, '360']));
          }}
          onClosed={close}
        />
      )}
      {drawer?.type === 'update' && (
        <UpdateDrawer
          id={drawer.id}
          onClosed={() => {
            close();
            opener.current?.focus();
          }}
        />
      )}
    </>
  );
}
`,"features/customer/pages/profile.page.tsx":`import { useState, type ReactNode } from 'react';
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
        title={\`Hồ sơ khách hàng #\${customer.code}\`}
        description={\`\${customer.name} · \${customerTypeName(customer.type)}\`}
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
                ariaLabel={key === 'debts' && overdue ? \`Công nợ, \${overdue} hóa đơn quá hạn\` : undefined}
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
`,"features/customer/pages/sheet.page.tsx":`import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdDataState } from '@sdcorejs/react/components/data-state';
import { SdInform } from '@sdcorejs/react/components/inform';
import { SdSection, SdSectionItem } from '@sdcorejs/react/components/section';
import { sdEmpty, useSdFormat } from '@sdcorejs/react/pipes';
import { SdPageDetail } from '@sdcorejs/react/modules/layout';
import { SdPermission, useSdPermission } from '@sdcorejs/react/modules/permission';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import type { Resource } from '../../../utils/use-resource.js';
import { CustomerRelation, type CustomerRelationKind } from '../components/customer-relation.js';
import { UpdateDrawer } from '../components/update-drawer.js';
import { customerStatusBadge, customerTypeName } from '../services/customer.model.js';
import type { CustomerPageProps } from './profile.page.js';

const RELATIONS = [
  { kind: 'orders', id: 'don-hang', title: 'Đơn hàng' },
  { kind: 'debts', id: 'cong-no', title: 'Công nợ' },
  { kind: 'documents', id: 'tai-lieu', title: 'Tài liệu' },
  { kind: 'activity', id: 'hoat-dong', title: 'Hoạt động' },
] as const;

type States = Partial<Record<CustomerRelationKind, Resource<unknown>['state']>>;

/** Draws \`children\` once the place comes near the screen, or at once for printing. */
function WhenNear({ now, waiting, children }: { now: boolean; waiting: ReactNode; children: ReactNode }) {
  const [place, setPlace] = useState<HTMLElement | null>(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  if (now && !near) setNear(true);
  useEffect(() => {
    if (!place || near) return;
    const observer = new IntersectionObserver(
      (entries) => entries.some((entry) => entry.isIntersecting) && setNear(true),
      { rootMargin: '200px' },
    );
    observer.observe(place);
    return () => observer.disconnect();
  }, [place, near]);
  return <div ref={setPlace}>{near ? children : waiting}</div>;
}

/** Everything about a customer below each other, to read and to print. Parts further down load when they come near. */
export default function SheetPage({ customer, onSaved }: CustomerPageProps) {
  const { hasPermission } = useSdPermission();
  const { href } = usePatternRouter();
  const { date } = useSdFormat();
  const [updating, setUpdating] = useState(false);
  const [versions, setVersions] = useState<Partial<Record<CustomerRelationKind, number>>>({});
  const [states, setStates] = useState<States>({});
  const [printing, setPrinting] = useState(false);
  const [printError, setPrintError] = useState(false);
  const relations = RELATIONS.filter(
    ({ kind }) => kind !== 'debts' || hasPermission('PATTERN_CUSTOMER_R_DEBTS'),
  );
  const answers = relations.map(({ kind }) => states[kind]);
  const settled = answers.every((state) => state === 'ready' || state === 'error');
  const failed = answers.includes('error');

  const report = useCallback(
    (kind: CustomerRelationKind, state: Resource<unknown>['state']) =>
      setStates((old) => ({ ...old, [kind]: state })),
    [],
  );
  const reread = (kinds: readonly CustomerRelationKind[]) => {
    setVersions((old) => ({
      ...old,
      ...Object.fromEntries(kinds.map((kind) => [kind, (old[kind] ?? 0) + 1])),
    }));
    setStates((old) => ({ ...old, ...Object.fromEntries(kinds.map((kind) => [kind, 'loading'])) }));
  };

  useEffect(() => {
    if (!printing || !settled) return;
    // The last answers are on the page now. The dialog of the browser stops everything else.
    const timer = setTimeout(() => {
      setPrinting(false);
      setPrintError(failed);
      if (!failed) window.print();
    });
    return () => clearTimeout(timer);
  }, [printing, settled, failed]);

  function print() {
    setPrintError(false);
    reread(relations.map(({ kind }) => kind).filter((kind) => states[kind] === 'error'));
    setPrinting(true);
  }

  return (
    <>
      <SdPageDetail
        toc
        className="sd-pattern-sheet"
        title={\`Hồ sơ khách hàng #\${customer.code}\`}
        description={\`\${customer.name} · \${customerTypeName(customer.type)}\`}
        badges={[customerStatusBadge(customer.status)]}
        backLink={href(['customer'])}
        headerRight={
          <div className="sd-pattern-actions">
            <SdButton
              title="In hồ sơ"
              type="light"
              color="primary"
              prefixIcon="print"
              autoId="customer-sheet-print"
              loading={printing}
              onClick={print}
            />
            <SdPermission permission="PATTERN_CUSTOMER_U_UPDATE">
              <SdButton
                title="Cập nhật khách hàng"
                type="fill"
                color="primary"
                prefixIcon="edit"
                autoId="customer-sheet-update"
                onClick={() => setUpdating(true)}
              />
            </SdPermission>
          </div>
        }
      >
        {printError && (
          <SdInform
            error
            live
            description="Chưa thể in vì một phần hồ sơ chưa tải được. Bấm In hồ sơ để thử lại."
          />
        )}
        <div className="sd-pattern-stack">
          <SdSection id="thong-tin" title="Thông tin chung" dividers="header">
            <SdSectionItem label="Mã khách hàng">{customer.code}</SdSectionItem>
            <SdSectionItem label="Tên khách hàng">{customer.name}</SdSectionItem>
            <SdSectionItem label="Loại khách hàng">
              {customerTypeName(customer.type) + (customer.tier === 'vip' ? ' · VIP' : '')}
            </SdSectionItem>
            {customer.type === 'business' && (
              <SdSectionItem label="Mã số thuế">{sdEmpty(customer.taxCode)}</SdSectionItem>
            )}
            <SdSectionItem label="Ngày tạo">{date(customer.createdAt)}</SdSectionItem>
            <SdSectionItem label="Ghi chú">{sdEmpty(customer.note)}</SdSectionItem>
          </SdSection>
          <SdSection id="lien-he" title="Liên hệ" dividers="header">
            <SdSectionItem label="Email">{customer.email}</SdSectionItem>
            <SdSectionItem label="Điện thoại">{customer.phone}</SdSectionItem>
            <SdSectionItem label="Địa chỉ">{sdEmpty(customer.address)}</SdSectionItem>
          </SdSection>
          {relations.map(({ kind, id, title }) => (
            <WhenNear
              key={kind}
              now={printing}
              waiting={
                <SdSection id={id} title={title} dividers="header">
                  <SdDataState compact state="loading" />
                </SdSection>
              }
            >
              <CustomerRelation
                customerId={customer.id}
                kind={kind}
                title={title}
                limit={null}
                sectionId={id}
                autoId={'customer-sheet-section-' + id}
                more={href(['customer', customer.id, '360'], { tab: kind })}
                version={versions[kind]}
                onStateChange={report}
              />
            </WhenNear>
          ))}
        </div>
      </SdPageDetail>
      {updating && (
        <UpdateDrawer
          id={customer.id}
          onSaved={(saved) => {
            onSaved(saved);
            reread(['activity']);
          }}
          onClosed={() => setUpdating(false)}
        />
      )}
    </>
  );
}
`,"features/customer/routes.tsx":`import { lazy } from 'react';
import type { PatternRoute } from '../../core/routing/pattern-route.js';
import { CustomerRecord } from './components/customer-record.js';

const ListPage = lazy(() => import('./pages/list.page.js'));
const ProfilePage = lazy(() => import('./pages/profile.page.js'));
const SheetPage = lazy(() => import('./pages/sheet.page.js'));

/**
 * Detail, create and update open in a drawer over the list, without an address of their own. The 360° profile and the
 * sheet are pages in the place of the list.
 */
export const routes: readonly PatternRoute[] = [
  {
    path: '',
    permission: 'PATTERN_CUSTOMER_R_LIST',
    render: ({ child }) => <ListPage child={child} />,
    children: [
      {
        path: ':id/360',
        permission: 'PATTERN_CUSTOMER_R_DETAIL',
        render: ({ params: { id = '' } }) => (
          <CustomerRecord id={id}>
            {(customer, onSaved) => <ProfilePage key={id} customer={customer} onSaved={onSaved} />}
          </CustomerRecord>
        ),
      },
      {
        path: ':id/sheet',
        permission: 'PATTERN_CUSTOMER_R_DETAIL',
        render: ({ params: { id = '' } }) => (
          <CustomerRecord id={id}>
            {(customer, onSaved) => <SheetPage key={id} customer={customer} onSaved={onSaved} />}
          </CustomerRecord>
        ),
      },
    ],
  },
];
`,"features/customer/services/customer.model.ts":`import type { SdBadgeData } from '@sdcorejs/react/components/badge';
import type { PagingReq, PagingRes } from '@sdcorejs/utils/models';
import type { OrderStatus } from '../../order/services/order.model.js';

export type CustomerType = 'individual' | 'business';
export type CustomerTier = 'standard' | 'vip';
export type CustomerStatus = 'active' | 'inactive';

export const CUSTOMER_TYPE_OPTIONS = [
  { id: 'individual', name: 'Cá nhân' },
  { id: 'business', name: 'Doanh nghiệp' },
] satisfies { id: CustomerType; name: string }[];

export const CUSTOMER_STATUS_OPTIONS = [
  { id: 'active', name: 'Đang hoạt động', color: 'success' },
  { id: 'inactive', name: 'Ngừng hoạt động', color: 'secondary' },
] satisfies { id: CustomerStatus; name: string; color: SdBadgeData['color'] }[];

/** Group of a score card. \`null\` is all customers. */
export type CustomerSegment = 'individual' | 'business' | 'vip';

export interface CustomerDto {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly type: CustomerType;
  readonly tier: CustomerTier;
  readonly email: string;
  readonly phone: string;
  readonly address: string;
  readonly taxCode: string | null;
  readonly status: CustomerStatus;
  /** Current debt (₫). */
  readonly debt: number;
  readonly createdAt: string;
  readonly note: string | null;
}

export type CustomerListReq = PagingReq<CustomerDto>;
export type CustomerListRes = PagingRes<CustomerDto>;

/** Customers by group, with the filters of the list but without the chosen group. */
export type CustomerCounts = Record<'all' | CustomerSegment, number>;

export interface CustomerSaveReq {
  readonly name: string;
  readonly type: CustomerType;
  readonly tier: CustomerTier;
  readonly email: string;
  readonly phone: string;
  readonly address: string;
  readonly taxCode: string | null;
  readonly status: CustomerStatus;
  readonly note: string | null;
}

/** Row of the tab with the orders in the 360° profile. */
export interface CustomerOrderDto {
  readonly id: string;
  readonly code: string;
  readonly createdAt: string;
  readonly total: number;
  readonly status: OrderStatus;
}

/** Row of the tab with the debts. */
export interface CustomerDebtDto {
  readonly id: string;
  readonly orderId: string;
  readonly orderCode: string;
  readonly dueDate: string;
  readonly amount: number;
  readonly status: 'OVERDUE' | 'CURRENT';
  readonly overdueDays: number;
}

/** Row of the tab with the documents. */
export interface CustomerDocumentDto {
  readonly id: string;
  readonly name: string;
  readonly size: number;
  readonly uploadedAt: string;
  /** PDF rendition for the embedded viewer, including documents originally uploaded in Office formats. */
  readonly previewUrl: string;
}

export interface CustomerActivityDto {
  readonly id: string;
  readonly title: string;
  readonly category: string;
  readonly date: string;
}

export interface CustomerSummaryDto {
  readonly debtTotal: number;
  readonly overdueTotal: number;
  readonly overdueCount: number;
  readonly revenue12m: number;
  readonly orderCount: number;
  readonly documentCount: number;
  readonly lastOrder: {
    readonly id: string;
    readonly code: string;
    readonly date: string;
    readonly status: OrderStatus;
  } | null;
  readonly owner: { readonly name: string; readonly team: string };
}

export function customerStatusBadge(status: CustomerStatus): SdBadgeData {
  const option = CUSTOMER_STATUS_OPTIONS.find((item) => item.id === status);
  return { type: 'round', title: option?.name ?? status, color: option?.color };
}

export function customerTypeName(type: CustomerType): string {
  return CUSTOMER_TYPE_OPTIONS.find((item) => item.id === type)?.name ?? type;
}

export function debtStatusBadge(debt: CustomerDebtDto): SdBadgeData {
  return debt.status === 'OVERDUE'
    ? { type: 'round', title: \`Quá hạn \${debt.overdueDays} ngày\`, color: 'error' }
    : { type: 'round', title: 'Trong hạn', color: 'secondary' };
}

/** What every part of the 360° profile gets. */
export interface CustomerRelationProps {
  customerId: string;
  /** Another number reads again, for example after a save. */
  version?: number;
}
`,"features/customer/services/customer.service.ts":`import type { Filter, PagingReq, PagingRes } from '@sdcorejs/utils/models';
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
  /** Records by ID for relations and for the chosen value of \`CustomerSelect\`. */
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

  /** \`detail(id)\`, kept for as long as the screens are open. */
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
`,"features/import/components/mapping-form.tsx":`import { useMemo } from 'react';
import { SdSelect } from '@sdcorejs/react/forms/select';
import { IMPORT_FIELDS, type ImportMapping } from '../services/import.model.js';

export interface MappingFormProps {
  /** The columns of the source. */
  columns: readonly string[];
  mapping: ImportMapping;
  onMappingChange: (mapping: ImportMapping) => void;
  showErrors: boolean;
}

/** The column of the source for each field. The code and the name need one. */
export function MappingForm({ columns, mapping, onMappingChange, showErrors }: MappingFormProps) {
  const items = useMemo(() => columns.map((value) => ({ value })), [columns]);
  return (
    <div className="sd-pattern-fields" data-flush="">
      {IMPORT_FIELDS.map(({ field, label, required }) => (
        <SdSelect
          key={field}
          label={label}
          items={items}
          valueField="value"
          displayField="value"
          required={required}
          autoId={'import-map-' + field}
          model={mapping[field]}
          inlineError={
            required && showErrors && !mapping[field] ? \`Chọn cột cho \${label.toLowerCase()}.\` : undefined
          }
          onModelChange={(value) =>
            onMappingChange({ ...mapping, [field]: typeof value === 'string' && value ? value : null })
          }
        />
      ))}
    </div>
  );
}
`,"features/import/components/preview-view.tsx":`import { useMemo } from 'react';
import { SdTable, type SdTableOption } from '@sdcorejs/react/components/table';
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
`,"features/import/pages/flow.page.tsx":`import { useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdInform } from '@sdcorejs/react/components/inform';
import { SdSection, SdSectionItem } from '@sdcorejs/react/components/section';
import { SdSegmentedComponent } from '@sdcorejs/react/forms/segmented';
import { SdStep, SdStepper } from '@sdcorejs/react/components/stepper';
import { SdHref } from '@sdcorejs/react/directives';
import { useSdForm } from '@sdcorejs/react/forms/models';
import { SdTextarea } from '@sdcorejs/react/forms/textarea';
import { useSdConfirm } from '@sdcorejs/react/services/confirm';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPage } from '@sdcorejs/react/modules/layout';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import { focusFirstInvalid } from '../../../utils/focus-first-invalid.js';
import { MappingForm } from '../components/mapping-form.js';
import { PreviewView } from '../components/preview-view.js';
import {
  guessMapping,
  IMPORT_FIELDS,
  IMPORT_SAMPLE,
  parseCsv,
  type ImportCommitRes,
  type ImportDuplicatePolicy,
  type ImportMapping,
  type ImportPreviewRowDto,
} from '../services/import.model.js';
import { ImportService, type ImportRowReq } from '../services/import.service.js';

const DUPLICATES: { value: ImportDuplicatePolicy; label: string }[] = [
  { value: 'skip', label: 'Bỏ qua dòng trùng' },
  { value: 'overwrite', label: 'Ghi đè sản phẩm đã có' },
];

const NO_MAPPING: ImportMapping = { code: null, name: null, unit: null, price: null };

/**
 * Steps from left to right: a page with the buttons of the steps in its footer. Four steps keep their values on
 * the way back. Each one checks its own values before the next opens, and only the last one writes.
 */
export default function FlowPage() {
  const imports = useApiService(ImportService);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const { href } = usePatternRouter();
  const host = useRef<HTMLDivElement>(null);
  /** Lets the field of the source show its error before the user typed anything. */
  const sourceForm = useSdForm();
  const [step, setStep] = useState(0);
  /** How many steps passed their check. A click on a heading cannot jump over the others. */
  const [passed, setPassed] = useState(0);
  const [showErrors, setShowErrors] = useState(false);
  const [source, setSource] = useState('');
  const [mapping, setMapping] = useState(NO_MAPPING);
  const [preview, setPreview] = useState<readonly ImportPreviewRowDto[]>([]);
  const [duplicates, setDuplicates] = useState<ImportDuplicatePolicy>('skip');
  const [checking, setChecking] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [result, setResult] = useState<ImportCommitRes | null>(null);
  const { columns, rows } = useMemo(() => parseCsv(source), [source]);

  const count = (kind: ImportPreviewRowDto['result']) => preview.filter((row) => row.result === kind).length;
  const added = count('new');
  const repeated = count('duplicate');
  const invalid = count('invalid');
  const gate = (index: number) => ({ invalid: index >= passed });

  /** Another source has to pass all steps again. */
  function editSource(value: string) {
    setSource(value);
    setPassed(0);
  }

  /** Other columns make another preview. */
  function editMapping(value: ImportMapping) {
    setMapping(value);
    setPassed((old) => Math.min(old, 1));
  }

  const mappedRows = (): ImportRowReq[] => {
    const cell = (row: Readonly<Record<string, string>>, column: string | null, none = '') =>
      column ? (row[column] ?? '') : none;
    return rows.map((row) => ({
      code: cell(row, mapping.code),
      name: cell(row, mapping.name),
      unit: cell(row, mapping.unit),
      price: cell(row, mapping.price, '0'),
    }));
  };

  /** The errors of this step have to be on the screen before the first one gets the focus. */
  function refuse() {
    flushSync(() => {
      sourceForm.markAllAsTouched();
      setShowErrors(true);
    });
    focusFirstInvalid(host.current);
  }

  async function check(): Promise<boolean> {
    setChecking(true);
    try {
      setPreview((await imports.preview(mappedRows())).rows);
      return true;
    } catch (error) {
      notify.error(apiErrorMessage(error, 'Không kiểm tra được dữ liệu. Thử lại.'));
      return false;
    } finally {
      setChecking(false);
    }
  }

  async function next() {
    if (step === 0) {
      if (!rows.length) return refuse();
      // The source did not change since the last time: what the user chose for its columns stays.
      if (passed === 0) setMapping(guessMapping(columns));
    }
    if (step === 1) {
      if (IMPORT_FIELDS.some(({ field, required }) => required && !mapping[field])) return refuse();
      if (!(await check())) return;
    }
    setShowErrors(false);
    setPassed((old) => Math.max(old, step + 1));
    setStep(step + 1);
  }

  async function commit() {
    const overwritten = duplicates === 'overwrite' ? repeated : 0;
    try {
      await confirm.confirm(
        \`Thêm \${added} sản phẩm\${overwritten ? \`, ghi đè \${overwritten} sản phẩm\` : ''}?\`,
        { title: 'Nhập dữ liệu', yesTitle: 'Nhập dữ liệu', noTitle: 'Không' },
      );
    } catch {
      return;
    }
    setCommitting(true);
    try {
      setResult(await imports.commit(mappedRows(), duplicates));
    } catch (error) {
      notify.error(apiErrorMessage(error, 'Không nhập được dữ liệu. Thử lại.'));
    } finally {
      setCommitting(false);
    }
  }

  return (
    <SdPage
      title="Nhập dữ liệu sản phẩm"
      description="Nhập danh mục sản phẩm từ tệp CSV."
      backLink={href([])}
      width="medium"
      footerLeft={
        <SdButton
          title="Quay lại"
          type="outline"
          autoId="import-previous"
          disabled={step === 0 || checking || committing || !!result}
          onClick={() => setStep(step - 1)}
        />
      }
      footerRight={
        step < 3 ? (
          <SdButton
            title="Tiếp tục"
            type="fill"
            color="primary"
            autoId="import-next"
            loading={checking}
            onClick={() => void next()}
          />
        ) : (
          !result && (
            <SdButton
              title="Nhập dữ liệu"
              type="fill"
              color="primary"
              autoId="import-commit"
              loading={committing}
              onClick={() => void commit()}
            />
          )
        )
      }
    >
      <div ref={host}>
        <SdStepper linear selectedIndex={step} onSelectedIndexChange={setStep} autoId="import-steps">
          <SdStep label="Nguồn dữ liệu" stepControl={gate(0)} editable={!result}>
            <div className="sd-pattern-stack">
              <SdInform type="tip" description="Dán nội dung CSV có dòng tiêu đề, hoặc dùng dữ liệu mẫu." />
              <SdTextarea
                form={sourceForm}
                name="source"
                label="Nội dung CSV"
                autoId="import-source"
                model={source}
                onModelChange={(value) => editSource(value ?? '')}
                inlineError={
                  showErrors && !rows.length ? 'Cần ít nhất một dòng dữ liệu dưới dòng tiêu đề.' : undefined
                }
                maxlength={20_000}
                required
              />
              <div>
                <SdButton
                  title="Dùng dữ liệu mẫu"
                  type="text"
                  prefixIcon="description"
                  autoId="import-sample"
                  onClick={() => editSource(IMPORT_SAMPLE)}
                />
              </div>
            </div>
          </SdStep>
          <SdStep label="Nhận diện & ánh xạ" stepControl={gate(1)} editable={!result}>
            <div className="sd-pattern-stack">
              <div className="sd-pattern-note">{\`Đọc được \${rows.length} dòng, \${columns.length} cột.\`}</div>
              <MappingForm
                columns={columns}
                mapping={mapping}
                onMappingChange={editMapping}
                showErrors={showErrors}
              />
            </div>
          </SdStep>
          <SdStep label="Xem trước & xung đột" stepControl={gate(2)} editable={!result}>
            <div className="sd-pattern-stack">
              <div>{\`\${added} dòng mới · \${repeated} dòng trùng mã · \${invalid} dòng lỗi (bỏ qua)\`}</div>
              <PreviewView rows={preview} />
              {repeated > 0 && (
                <SdSegmentedComponent
                  ariaLabel="Xử lý dòng trùng"
                  autoId="import-duplicates"
                  items={DUPLICATES}
                  model={duplicates}
                  onSdChange={(value) => setDuplicates(value === 'overwrite' ? 'overwrite' : 'skip')}
                />
              )}
            </div>
          </SdStep>
          <SdStep label="Xác nhận">
            <div className="sd-pattern-stack">
              {result ? (
                <>
                  <SdInform
                    success
                    live
                    title="Đã nhập dữ liệu"
                    description={\`\${result.created} sản phẩm mới, \${result.updated} cập nhật, \${result.skipped} bỏ qua.\`}
                  />
                  <div>
                    <SdHref className="sd-pattern-link" url={href(['product'])}>
                      Xem danh sách sản phẩm
                    </SdHref>
                  </div>
                </>
              ) : (
                <SdSection title="Tóm tắt">
                  <SdSectionItem label="Thêm mới">{added}</SdSectionItem>
                  <SdSectionItem label="Trùng mã">
                    {\`\${repeated} (\${duplicates === 'overwrite' ? 'ghi đè' : 'bỏ qua'})\`}
                  </SdSectionItem>
                  <SdSectionItem label="Lỗi, bỏ qua">{invalid}</SdSectionItem>
                </SdSection>
              )}
            </div>
          </SdStep>
        </SdStepper>
      </div>
    </SdPage>
  );
}
`,"features/import/routes.tsx":`import { lazy } from 'react';
import type { PatternRoute } from '../../core/routing/pattern-route.js';

const FlowPage = lazy(() => import('./pages/flow.page.js'));

export const routes: readonly PatternRoute[] = [
  { path: '', permission: 'PATTERN_IMPORT_C_IMPORT', render: () => <FlowPage /> },
];
`,"features/import/services/import.model.ts":`/** Field of a product that takes imported values. */
export type ImportField = 'code' | 'name' | 'unit' | 'price';

export const IMPORT_FIELDS: readonly {
  readonly field: ImportField;
  readonly label: string;
  readonly required: boolean;
  readonly aliases: readonly string[];
}[] = [
  {
    field: 'code',
    label: 'Mã sản phẩm',
    required: true,
    aliases: ['mã', 'ma', 'code', 'mã sản phẩm', 'ma san pham'],
  },
  {
    field: 'name',
    label: 'Tên sản phẩm',
    required: true,
    aliases: ['tên', 'ten', 'name', 'tên sản phẩm', 'ten san pham'],
  },
  {
    field: 'unit',
    label: 'Đơn vị tính',
    required: false,
    aliases: ['đơn vị', 'don vi', 'đvt', 'unit', 'đơn vị tính'],
  },
  {
    field: 'price',
    label: 'Giá bán',
    required: false,
    aliases: ['giá', 'gia', 'giá bán', 'gia ban', 'price'],
  },
];

/** Column of the source for each field. \`null\` leaves the field out. */
export type ImportMapping = Record<ImportField, string | null>;

/** The table read from the source: names of the columns, and rows with their values by column. */
export interface ImportSource {
  readonly columns: readonly string[];
  readonly rows: readonly Readonly<Record<string, string>>[];
}

/** What the API found in one row. */
export interface ImportPreviewRowDto {
  readonly index: number;
  readonly code: string;
  readonly name: string;
  readonly unit: string;
  readonly price: number;
  readonly result: 'new' | 'duplicate' | 'invalid';
  readonly message?: string;
}

/** What happens to a row with the code of an existing product. */
export type ImportDuplicatePolicy = 'skip' | 'overwrite';

export interface ImportCommitRes {
  readonly created: number;
  readonly updated: number;
  readonly skipped: number;
}

/** Sample source: new rows, a row with a known code and rows with errors. */
export const IMPORT_SAMPLE = [
  'Mã,Tên sản phẩm,Đơn vị,Giá bán',
  'SP-001,Nước suối 500ml (mẫu mới),Chai,6000',
  'SP-901,Sữa hạt óc chó 1L,Hộp,52000',
  'SP-902,Bánh quy yến mạch,Gói,28000',
  ',Sản phẩm thiếu mã,Cái,1000',
  'SP-903,Kẹo bạc hà,Gói,abc',
  'SP-904,Nước tăng lực 250ml,Lon,12000',
].join('\\n');

/** Reads CSV with a heading line, separated by commas or semicolons. */
export function parseCsv(text: string): ImportSource {
  const [head, ...lines] = text
    .split(/\\r?\\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (!head || !lines.length) return { columns: [], rows: [] };
  const separator = head.includes(';') ? ';' : ',';
  const split = (line: string) => line.split(separator).map((cell) => cell.trim().replace(/^"(.*)"$/, '$1'));
  const columns = split(head);
  const rows = lines.map((line) => {
    const cells = split(line);
    return Object.fromEntries(columns.map((column, index) => [column, cells[index] ?? '']));
  });
  return { columns, rows };
}

/** Chooses the columns by their names. */
export function guessMapping(columns: readonly string[]): ImportMapping {
  const normalized = columns.map((column) => column.trim().toLowerCase());
  const mapping = {} as ImportMapping;
  for (const { field, aliases } of IMPORT_FIELDS) {
    const index = normalized.findIndex((column) => aliases.includes(column));
    mapping[field] = columns[index] ?? null;
  }
  return mapping;
}
`,"features/import/services/import.service.ts":`import { BaseApiService } from '../../../services/base-api.service.js';
import type {
  ImportCommitRes,
  ImportDuplicatePolicy,
  ImportField,
  ImportPreviewRowDto,
} from './import.model.js';

export type ImportRowReq = Readonly<Record<ImportField, string>>;

/** Imports products together. The API sorts the rows first, then writes them the way the user chose for duplicates. */
export class ImportService extends BaseApiService {
  preview(rows: readonly ImportRowReq[]): Promise<{ rows: ImportPreviewRowDto[] }> {
    return this.api.post(this.apiUrl('products', 'import', 'preview'), { rows });
  }

  commit(rows: readonly ImportRowReq[], duplicates: ImportDuplicatePolicy): Promise<ImportCommitRes> {
    return this.api.post(this.apiUrl('products', 'import'), { rows, duplicates });
  }
}
`,"features/order/components/approval-steps.tsx":`import { useMemo } from 'react';
import type { Color } from '@sdcorejs/utils/models';
import type { SdBadgeData } from '@sdcorejs/react/components/badge';
import { SdSection } from '@sdcorejs/react/components/section';
import { SdTimeline, type SdTimelineItem } from '@sdcorejs/react/components/timeline';
import type { OrderApprovalStepDto, OrderDto } from '../services/order.model.js';

interface Step {
  action: string;
  icon: string;
  color: Color;
  badge?: SdBadgeData;
}
const STEP: Readonly<Record<OrderApprovalStepDto['action'], Step>> = {
  submit: { action: 'gửi duyệt', icon: 'send', color: 'primary' },
  approve: {
    action: 'duyệt',
    icon: 'check',
    color: 'success',
    badge: { title: 'Đã duyệt', color: 'success' },
  },
  reject: {
    action: 'từ chối',
    icon: 'close',
    color: 'error',
    badge: { title: 'Từ chối', color: 'error' },
  },
};

const eventsOf = ({ approvalHistory, createdAt, creator }: OrderDto): SdTimelineItem[] => [
  {
    id: 'created',
    at: createdAt,
    icon: 'add',
    content: { layout: 'event', data: { title: creator + ' tạo đơn' } },
  },
  ...approvalHistory.map((step, index): SdTimelineItem => {
    const { action, icon, color, badge } = STEP[step.action];
    return {
      id: 'step-' + index,
      at: step.at,
      icon,
      color,
      content: { layout: 'event', data: { title: \`\${step.by} \${action}\`, badge, note: step.reason } },
    };
  }),
];

/** What happened to an order until now, oldest first: who made it, who sent it for approval and who decided. */
export function ApprovalSteps({ order }: { order: OrderDto }) {
  const items = useMemo(() => eventsOf(order), [order]);
  return (
    <SdSection title="Quy trình duyệt">
      <div className="sd-pattern-fields">
        <SdTimeline
          groupBy="none"
          size="sm"
          autoId="order-approval"
          ariaLabel="Quy trình duyệt"
          items={items}
        />
        {!order.approvalHistory.length && <small>Chưa gửi duyệt</small>}
      </div>
    </SdSection>
  );
}
`,"features/order/components/bulk-result.tsx":`import { SdInform } from '@sdcorejs/react/components/inform';

/** The answer to an action on several orders. */
export interface OrderBulkSummary {
  /** What happened, for example "Đã xác nhận". */
  readonly done: string;
  readonly total: number;
  readonly failed: readonly { readonly id: string; readonly code: string; readonly message: string }[];
}

export interface BulkResultProps {
  result: OrderBulkSummary;
  /** Runs the action again for the orders that failed. */
  onRetry: () => void;
  onDismiss: () => void;
}

/** "Đã xác nhận 8/10. 2 đơn lỗi." with the reason for each order, and a button that tries those again. */
export function BulkResult({ result: { done, total, failed }, onRetry, onDismiss }: BulkResultProps) {
  const some = failed.length > 0;
  return (
    <SdInform
      autoId="order-bulk-result"
      color={some ? 'warning' : 'success'}
      title={\`\${done} \${total - failed.length}/\${total}.\` + (some ? \` \${failed.length} đơn lỗi.\` : '')}
      description={failed.map(({ code, message }) => \`\${code}: \${message}\`).join(' ') || undefined}
      actionLabel={some ? 'Thử lại phần lỗi' : undefined}
      closable
      live
      onAction={onRetry}
      onClosed={onDismiss}
    />
  );
}
`,"features/order/components/line-fields.tsx":`import { SdInputNumber } from '@sdcorejs/react/forms/input-number';
import type { RecordForm } from '../../../utils/use-record-form.js';
import { ProductSelect } from '../../product/components/product-select.js';
import type { OrderFormValue } from './order-form.js';
import type { OrderLineValue, useOrderLines } from './use-order-lines.js';

export interface LineFieldProps {
  record: RecordForm<OrderFormValue>;
  actions: Pick<ReturnType<typeof useOrderLines>, 'change' | 'pick'>;
  line: OrderLineValue;
  /** Place of the line. The API names its errors \`lines.<index>.<field>\`. */
  index: number;
}

/** The product of a line. The error, of the form or of the API, is an icon in the field, so the line keeps its height. */
export function LineProduct({ record: { form, errors }, actions, line, index }: LineFieldProps) {
  const name = \`lines.\${index}.productId\`;
  return (
    <ProductSelect
      form={form}
      name={name}
      label=""
      aria-label={\`Sản phẩm, dòng \${index + 1}\`}
      size="sm"
      hideInlineError
      autoId={\`order-line-\${index}-product\`}
      model={line.productId}
      onModelChange={(id) => void actions.pick(line.key, id)}
      inlineError={errors[name]}
      required
    />
  );
}

export function LineNumber({
  record: { form, errors },
  actions,
  line,
  index,
  field,
}: LineFieldProps & { field: 'quantity' | 'unitPrice' }) {
  const name = \`lines.\${index}.\${field}\`;
  return (
    <SdInputNumber
      form={form}
      name={name}
      aria-label={\`\${field === 'quantity' ? 'Số lượng' : 'Đơn giá'}, dòng \${index + 1}\`}
      size="sm"
      hideInlineError
      type="positive"
      precision={0}
      autoId={\`order-line-\${index}-\${field === 'quantity' ? 'quantity' : 'unit-price'}\`}
      model={line[field]}
      onModelChange={(value) => actions.change(line.key, { [field]: value ?? null })}
      inlineError={errors[name]}
      required
    />
  );
}

/** The star of a required column. The fields tell a screen reader themselves. */
export const Star = () => (
  <span className="sd-pattern-star" aria-hidden="true">
    *
  </span>
);
`,"features/order/components/lines-form.tsx":`import { SdButton } from '@sdcorejs/react/components/button';
import { SdSection } from '@sdcorejs/react/components/section';
import { useSdFormat } from '@sdcorejs/react/pipes';
import type { RecordForm } from '../../../utils/use-record-form.js';
import { LineNumber, LineProduct, Star } from './line-fields.js';
import type { OrderFormValue } from './order-form.js';
import { lineAmount, useOrderLines } from './use-order-lines.js';

/**
 * The lines of an order in a plain \`<table>\`, edited in place. Choosing a product fills in the price; the amount and the
 * total follow. \`LinesTableForm\` draws the same lines with \`SdTable\`.
 */
export function LinesForm({ record }: { record: RecordForm<OrderFormValue> }) {
  const lines = useOrderLines(record);
  const { number } = useSdFormat();
  return (
    <SdSection
      title="Dòng hàng"
      headerRight={
        <SdButton
          title="Thêm dòng"
          prefixIcon="add"
          type="text"
          autoId="order-line-add"
          onClick={lines.add}
        />
      }
    >
      <div className="sd-pattern-lines">
        <table>
          <colgroup>
            <col />
            <col className="sd-pattern-lines__quantity" />
            <col className="sd-pattern-lines__money" />
            <col className="sd-pattern-lines__money" />
            <col className="sd-pattern-lines__action" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">
                Sản phẩm <Star />
              </th>
              <th scope="col" data-number="">
                Số lượng <Star />
              </th>
              <th scope="col" data-number="">
                Đơn giá (₫) <Star />
              </th>
              <th scope="col" data-number="">
                Thành tiền (₫)
              </th>
              <th scope="col">
                <span className="sd-pattern-hidden">Xóa dòng</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.lines.map((line, index) => {
              const field = { record, actions: lines, line, index };
              return (
                <tr key={line.key} data-line={index}>
                  <td>
                    <LineProduct {...field} />
                  </td>
                  <td>
                    <LineNumber {...field} field="quantity" />
                  </td>
                  <td>
                    <LineNumber {...field} field="unitPrice" />
                  </td>
                  <td data-number="" data-autoid={\`order-line-\${index}-amount\`}>
                    {number(lineAmount(line), 0)}
                  </td>
                  <td>
                    <SdButton
                      prefixIcon="delete"
                      type="text"
                      color="error"
                      size="sm"
                      tooltip="Xóa dòng"
                      autoId={\`order-line-\${index}-remove\`}
                      disabled={lines.lines.length === 1}
                      onClick={() => lines.remove(line.key)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={3} data-number="">
                Tổng tiền (₫)
              </th>
              <td data-number="" data-autoid="order-total">
                <strong>{number(lines.total, 0)}</strong>
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </SdSection>
  );
}
`,"features/order/components/lines-table-form.tsx":`import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdSection } from '@sdcorejs/react/components/section';
import { SdTable, type SdTableOption, type SdTableRef } from '@sdcorejs/react/components/table';
import { useSdFormat } from '@sdcorejs/react/pipes';
import type { RecordForm } from '../../../utils/use-record-form.js';
import { LineNumber, LineProduct, Star, type LineFieldProps } from './line-fields.js';
import type { OrderFormValue } from './order-form.js';
import { lineAmount, useOrderLines, type OrderLineValue } from './use-order-lines.js';

/** A row only says which line it is. Its cells read the rest. */
interface Row extends Pick<OrderLineValue, 'key'> {
  productId?: string;
  quantity?: number;
  unitPrice?: number;
  amount?: number;
}
type Actions = ReturnType<typeof useOrderLines>;

/**
 * The table keeps its option for as long as the form is open. Its cells read the lines from here, so typing in one field
 * does not read the table again.
 */
const LinesContext = createContext<{ record: RecordForm<OrderFormValue>; actions: Actions } | null>(null);

function Cell({ id, children }: { id: string; children: (field: LineFieldProps) => ReactNode }) {
  const context = useContext(LinesContext);
  const index = context?.actions.lines.findIndex(({ key }) => key === id) ?? -1;
  const line = context?.actions.lines[index];
  return context && line ? children({ ...context, line, index }) : null;
}
function Amount({ line, index }: LineFieldProps) {
  const { number } = useSdFormat();
  return <strong data-autoid={\`order-line-\${index}-amount\`}>{number(lineAmount(line), 0)}</strong>;
}
function Add() {
  const context = useContext(LinesContext);
  return (
    <SdButton
      tooltip="Thêm dòng"
      prefixIcon="add"
      size="sm"
      type="light"
      color="primary"
      autoId="order-line-add"
      onClick={() => context?.actions.add()}
    />
  );
}
const required = (title: string) => ({
  title,
  templateRef: () => (
    <>
      {title} <Star />
    </>
  ),
});

/**
 * The lines of an order in an \`SdTable\`: local, without pages and without filters. The button that adds a line is in the
 * header of the last column, above the buttons that remove one.
 */
export function LinesTableForm({ record }: { record: RecordForm<OrderFormValue> }) {
  const actions = useOrderLines(record);
  const { number } = useSdFormat();
  const table = useRef<SdTableRef<Row>>(null);
  const { lines } = actions;
  const keys = lines.map(({ key }) => key).join();
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  });
  const drawn = useRef(keys);
  useEffect(() => {
    if (drawn.current === keys) return;
    drawn.current = keys;
    table.current?.reload();
  }, [keys]);

  const option = useMemo<SdTableOption<Row>>(
    () => ({
      type: 'local',
      items: () => latest.current.lines.map(({ key }) => ({ key })),
      rowKey: 'key',
      filter: { disabled: true },
      paginate: { hidden: true, pageSize: 200 },
      reload: { visible: false },
      config: { visible: false },
      columns: [
        {
          field: 'productId',
          title: required('Sản phẩm'),
          type: 'string',
          minWidth: '180px',
          cell: {
            templateRef: ({ item }) => <Cell id={item.key}>{(field) => <LineProduct {...field} />}</Cell>,
          },
        },
        {
          field: 'quantity',
          title: required('Số lượng'),
          type: 'number',
          width: '96px',
          cell: {
            templateRef: ({ item }) => (
              <Cell id={item.key}>{(field) => <LineNumber {...field} field="quantity" />}</Cell>
            ),
          },
        },
        {
          field: 'unitPrice',
          title: required('Đơn giá (₫)'),
          type: 'number',
          width: '128px',
          cell: {
            templateRef: ({ item }) => (
              <Cell id={item.key}>{(field) => <LineNumber {...field} field="unitPrice" />}</Cell>
            ),
          },
        },
        {
          field: 'amount',
          title: 'Thành tiền (₫)',
          type: 'number',
          width: '128px',
          cell: { templateRef: ({ item }) => <Cell id={item.key}>{(field) => <Amount {...field} />}</Cell> },
        },
      ],
      command: {
        header: () => <Add />,
        commands: [
          {
            title: 'Xóa dòng',
            icon: 'delete',
            color: 'error',
            disabled: () => latest.current.lines.length === 1,
            click: ({ key }) => latest.current.remove(key),
          },
        ],
      },
    }),
    [],
  );
  const shared = useMemo(() => ({ record, actions }), [record, actions]);
  return (
    <SdSection title="Dòng hàng">
      <LinesContext value={shared}>
        <SdTable ref={table} autoId="order-lines" option={option} />
      </LinesContext>
      <div className="sd-pattern-lines__summary">
        <span>{lines.length + ' dòng hàng'}</span>
        <strong>
          Tổng tiền: <span data-autoid="order-total">{number(actions.total, 0)}</span> ₫
        </strong>
      </div>
    </SdSection>
  );
}
`,"features/order/components/lines-view.tsx":`import { useMemo } from 'react';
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
`,"features/order/components/order-actions.tsx":`import { useState } from 'react';
import { SdButton } from '@sdcorejs/react/components/button';
import { useSdConfirm } from '@sdcorejs/react/services/confirm';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import { canUpdateOrder, type OrderDto } from '../services/order.model.js';
import { OrderService } from '../services/order.service.js';

export interface OrderActionsProps {
  order: OrderDto;
  /** The order with its new status. */
  onChange: (order: OrderDto) => void;
}

const DONE = { submit: 'Đã gửi duyệt.', approve: 'Đã duyệt đơn.', reject: 'Đã từ chối đơn.' } as const;

/**
 * What the user may do with an order now. Each action asks first, and rejecting needs a reason. A failure leaves the
 * order as it is, to try again.
 */
export function OrderActions({ order, onChange }: OrderActionsProps) {
  const orders = useApiService(OrderService);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const [pending, setPending] = useState(false);

  /** Returns the reason for a rejection. Throws when the user says no. */
  async function ask(action: keyof typeof DONE): Promise<string | undefined> {
    if (action === 'reject')
      return confirm.withInput(\`Từ chối đơn \${order.code}. Lý do được gửi cho người lập đơn.\`, {
        title: 'Từ chối đơn hàng',
        label: 'Lý do từ chối',
        required: true,
        maxlength: 200,
        yesTitle: 'Từ chối',
        noTitle: 'Không',
        yesButtonColor: 'warning',
      });
    const approves = action === 'approve';
    await confirm.confirm(approves ? \`Duyệt đơn \${order.code}?\` : \`Gửi đơn \${order.code} cho người duyệt?\`, {
      title: approves ? 'Duyệt đơn hàng' : 'Gửi duyệt',
      yesTitle: approves ? 'Duyệt' : 'Gửi duyệt',
      noTitle: 'Không',
    });
    return undefined;
  }

  async function act(action: keyof typeof DONE) {
    let reason: string | undefined;
    try {
      reason = await ask(action);
    } catch {
      return;
    }
    setPending(true);
    try {
      onChange(await orders.act(action, { id: order.id, reason }));
      notify.success(DONE[action]);
    } catch (error) {
      notify.error(apiErrorMessage(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      {order.approval === 'submitted' && (
        <>
          <SdPermission permission="PATTERN_ORDER_U_REJECT">
            <SdButton
              title="Từ chối"
              prefixIcon="close"
              type="light"
              color="warning"
              autoId="order-reject"
              disabled={pending}
              onClick={() => void act('reject')}
            />
          </SdPermission>
          <SdPermission permission="PATTERN_ORDER_U_APPROVE">
            <SdButton
              title="Duyệt"
              prefixIcon="check"
              type="fill"
              color="success"
              autoId="order-approve"
              disabled={pending}
              onClick={() => void act('approve')}
            />
          </SdPermission>
        </>
      )}
      {canUpdateOrder(order) && (
        <>
          <SdPermission permission="PATTERN_ORDER_U_SUBMIT">
            <SdButton
              title="Gửi duyệt"
              prefixIcon="send"
              type="outline"
              autoId="order-submit"
              disabled={pending}
              onClick={() => void act('submit')}
            />
          </SdPermission>
          <SdPermission permission="PATTERN_ORDER_U_UPDATE">
            <SdButton
              title="Cập nhật đơn hàng"
              prefixIcon="edit"
              type="fill"
              color="primary"
              autoId="order-update"
              disabled={pending}
              onClick={() => go(href(['order', order.id, 'update']))}
            />
          </SdPermission>
        </>
      )}
    </>
  );
}
`,"features/order/components/order-form.tsx":`import { SdSection } from '@sdcorejs/react/components/section';
import { SdSelect } from '@sdcorejs/react/forms/select';
import { SdTextarea } from '@sdcorejs/react/forms/textarea';
import { queryOf } from '../../../core/routing/pattern-address.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import type { RecordForm } from '../../../utils/use-record-form.js';
import { CustomerSelect } from '../../customer/components/customer-select.js';
import {
  ORDER_CHANNELS,
  ORDER_PAYMENTS,
  ORDER_WAREHOUSES,
  type OrderDto,
  type OrderSaveReq,
} from '../services/order.model.js';
import { LinesForm } from './lines-form.js';
import { LinesTableForm } from './lines-table-form.js';
import { emptyLine, lineOf, type OrderLineValue } from './use-order-lines.js';

export interface OrderFormValue {
  readonly customerId: string | null;
  readonly channel: string;
  readonly warehouse: string;
  readonly payment: string;
  readonly note: string;
  readonly lines: readonly OrderLineValue[];
}

/** A new order starts with one empty line. */
export const emptyOrder = (): OrderFormValue => ({
  customerId: null,
  channel: ORDER_CHANNELS[0],
  warehouse: ORDER_WAREHOUSES[0],
  payment: ORDER_PAYMENTS[0],
  note: '',
  lines: [emptyLine()],
});

export const orderFormValue = (order: OrderDto): OrderFormValue => ({
  customerId: order.customerId,
  channel: order.channel,
  warehouse: order.warehouse,
  payment: order.payment,
  note: order.note ?? '',
  lines: order.lines.length ? order.lines.map(lineOf) : [emptyLine()],
});

export const orderSaveReq = ({ customerId, note, lines, ...value }: OrderFormValue): OrderSaveReq => ({
  ...value,
  customerId: customerId ?? '',
  note: note || null,
  lines: lines.map(({ productId, quantity, unitPrice }) => ({
    productId: productId ?? '',
    quantity: quantity ?? 0,
    unitPrice: unitPrice ?? 0,
  })),
});

const options = (values: readonly string[]) => values.map((value) => ({ value }));
const CHOICES = [
  { name: 'channel', label: 'Kênh bán', items: options(ORDER_CHANNELS) },
  { name: 'warehouse', label: 'Kho xuất', items: options(ORDER_WAREHOUSES) },
  { name: 'payment', label: 'Thanh toán', items: options(ORDER_PAYMENTS) },
] as const;

/** The form of an order: the head, the lines and a note. */
export function OrderForm({ record }: { record: RecordForm<OrderFormValue> }) {
  const { form, draft, errors, host } = record;
  const { value, patch } = draft;
  // \`?lines=table\` draws the lines with SdTable, to compare it with the plain table. A real screen picks one.
  const { url } = usePatternRouter();
  const Lines = queryOf(url).get('lines') === 'table' ? LinesTableForm : LinesForm;
  return (
    <div ref={host} className="sd-pattern-stack">
      <SdSection title="Thông tin chung">
        <div className="sd-pattern-grid">
          <CustomerSelect
            form={form}
            autoId="order-customer"
            model={value.customerId}
            onModelChange={(customerId) => patch({ customerId })}
            inlineError={errors['customerId']}
            required
          />
          {CHOICES.map(({ name, label, items }) => (
            <SdSelect
              key={name}
              form={form}
              name={name}
              label={label}
              model={value[name]}
              onModelChange={(next) => patch({ [name]: next as string })}
              inlineError={errors[name]}
              items={items}
              valueField="value"
              displayField="value"
              clearable={false}
              required
            />
          ))}
        </div>
      </SdSection>
      <Lines record={record} />
      <SdSection title="Ghi chú">
        <div className="sd-pattern-fields">
          <SdTextarea
            form={form}
            name="note"
            label="Ghi chú nội bộ"
            model={value.note}
            onModelChange={(note) => patch({ note: note ?? '' })}
            maxlength={500}
          />
        </div>
      </SdSection>
    </div>
  );
}
`,"features/order/components/order-link.tsx":`import { SdHref } from '@sdcorejs/react/directives';
import { useSdPermission } from '@sdcorejs/react/modules/permission';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';

/** The code of an order. It opens the order for a user who may see orders. */
export function OrderLink({ id, code }: { id: string; code: string }) {
  const { hasPermission } = useSdPermission();
  const { href } = usePatternRouter();
  if (!hasPermission('PATTERN_ORDER_R_DETAIL')) return <span>{code}</span>;
  return (
    <SdHref className="sd-pattern-link" url={href(['order', id, 'detail'])}>
      {code}
    </SdHref>
  );
}
`,"features/order/components/order-record.tsx":`import { useEffect, type ReactNode } from 'react';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { useApiService } from '../../../core/pattern-runtime.js';
import { PatternRecord, RECORD_TIMEOUT, recordOf } from '../../../core/routing/pattern-record.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { canUpdateOrder, type OrderDto } from '../services/order.model.js';
import { OrderService } from '../services/order.service.js';

/** Reads the order of the address before its page opens. A failure (404, 403, no answer) takes the place of the page. */
export function OrderRecord({
  id,
  children,
}: {
  id: string;
  /** \`onChange\` takes the order that an action returned. */
  children: (order: OrderDto, onChange: (order: OrderDto) => void) => ReactNode;
}) {
  const orders = useApiService(OrderService);
  return (
    <PatternRecord
      recordKey={id}
      load={(signal) => recordOf(id, orders.detail(id, { signal, timeout: RECORD_TIMEOUT }))}
    >
      {(order, { set }) => children(order, set)}
    </PatternRecord>
  );
}

/**
 * An order that is confirmed or waits for approval cannot be updated. Its detail opens instead of a form that the API
 * would refuse later.
 */
export function UpdatableOrder({ order, children }: { order: OrderDto; children: ReactNode }) {
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const allowed = canUpdateOrder(order);
  const detail = href(['order', order.id, 'detail']);
  useEffect(() => {
    if (allowed) return;
    notify.info(\`Đơn \${order.code} không còn sửa được.\`);
    go(detail, { replace: true });
  }, [allowed, notify, order.code, go, detail]);
  return allowed && children;
}
`,"features/order/components/summary-cards.tsx":`import { SdCard, SdCardGroup } from '@sdcorejs/react/components/card';
import { useSdPageList } from '@sdcorejs/react/modules/layout';
import type { OrderCounts, OrderStatus } from '../services/order.model.js';

const CARDS = [
  { key: 'all', label: 'Tổng đơn' },
  { key: 'pending', label: 'Chờ xác nhận' },
  { key: 'shipping', label: 'Đang giao' },
] as const;
type CardKey = (typeof CARDS)[number]['key'];

/** The tabs know more statuses than there are cards. For the others no card is chosen. */
const cardOf = (status: OrderStatus | null): CardKey | null =>
  CARDS.find(({ key }) => key === (status ?? 'all'))?.key ?? null;

export interface SummaryCardsProps {
  /** Null while they load. */
  counts: OrderCounts | null;
  /** The status that filters the list. Null shows all orders. */
  status: OrderStatus | null;
  onStatusChange: (status: OrderStatus | null) => void;
}

/**
 * Numbers above the list of orders. The first three filter by status, together with the tabs. The last one is only to
 * read. In a low window \`SdPageList\` makes the cards small.
 */
export function SummaryCards({ counts, status, onStatusChange }: SummaryCardsProps) {
  const compact = useSdPageList()?.compact;
  return (
    <div className="sd-pattern-cards" data-compact={compact || undefined}>
      <SdCardGroup
        autoId="order-summary"
        ariaLabel="Tóm tắt đơn hàng"
        model={cardOf(status)}
        // A second click on the chosen card, and the first card, take the filter away.
        onModelChange={(key) => onStatusChange(key === null || key === 'all' ? null : (key as OrderStatus))}
      >
        {CARDS.map(({ key, label }) => (
          <SdCard
            key={key}
            value={key}
            autoId={'order-summary-' + key}
            loading={!counts}
            content={{ layout: 'stat', data: { label, value: counts?.[key] ?? null } }}
          />
        ))}
        <SdCard
          behavior="static"
          autoId="order-summary-revenue"
          loading={!counts}
          content={{
            layout: 'stat',
            data: { label: 'Doanh thu hoàn tất', value: counts?.revenue ?? null, format: 'compact' },
          }}
        />
      </SdCardGroup>
    </div>
  );
}
`,"features/order/components/use-order-bulk.ts":`import { useCallback, useState, type RefObject } from 'react';
import type { SdTableRef } from '@sdcorejs/react/components/table';
import { useSdConfirm } from '@sdcorejs/react/services/confirm';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { useApiService } from '../../../core/pattern-runtime.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import type { OrderAction, OrderActionReq, OrderDto } from '../services/order.model.js';
import { OrderService } from '../services/order.service.js';
import type { OrderBulkSummary } from './bulk-result.js';

type Target = OrderActionReq & { readonly code: string };
interface Run {
  readonly action: OrderAction;
  readonly targets: readonly Target[];
  readonly summary: OrderBulkSummary;
}

/** The actions on the selected orders. Orders that succeed leave the selection, the others stay for another attempt. */
export function useOrderBulk(table: RefObject<SdTableRef<OrderDto> | null>) {
  const orders = useApiService(OrderService);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const [last, setLast] = useState<Run | null>(null);

  const run = useCallback(
    async (action: OrderAction, targets: readonly Target[]) => {
      try {
        const { results } = await orders.bulk(
          action,
          targets.map(({ id, reason }) => ({ id, reason })),
        );
        const done = new Set(results.filter(({ ok }) => ok).map(({ id }) => id));
        setLast({
          action,
          targets,
          summary: {
            done: action === 'confirm' ? 'Đã xác nhận' : 'Đã hủy',
            total: results.length,
            failed: results
              .filter(({ ok }) => !ok)
              .map(({ id, message }) => ({
                id,
                code: targets.find((target) => target.id === id)?.code ?? id,
                message: message ?? 'Không thực hiện được.',
              })),
          },
        });
        const selected = table.current?.selectedItems ?? [];
        table.current?.select(
          selected.filter(({ id }) => done.has(id)),
          false,
        );
      } catch (error) {
        notify.error(apiErrorMessage(error));
      }
    },
    [orders, notify, table],
  );

  const confirmOrders = useCallback(
    async (items: readonly OrderDto[]) => {
      try {
        await confirm.confirm(\`Xác nhận \${items.length} đơn hàng đã chọn? Đơn chuyển sang Đang giao.\`, {
          title: 'Xác nhận đơn hàng',
          yesTitle: 'Xác nhận',
          noTitle: 'Không',
        });
      } catch {
        return;
      }
      await run(
        'confirm',
        items.map(({ id, code }) => ({ id, code })),
      );
    },
    [confirm, run],
  );

  const cancelOrders = useCallback(
    async (items: readonly OrderDto[]) => {
      let reason: string;
      try {
        reason = await confirm.withInput(
          \`Hủy \${items.length} đơn hàng đã chọn. Lý do được ghi vào từng đơn.\`,
          {
            title: 'Hủy đơn hàng',
            label: 'Lý do hủy',
            required: true,
            maxlength: 200,
            yesTitle: 'Hủy đơn',
            noTitle: 'Không hủy',
            yesButtonColor: 'error',
          },
        );
      } catch {
        return;
      }
      await run(
        'cancel',
        items.map(({ id, code }) => ({ id, code, reason })),
      );
    },
    [confirm, run],
  );

  function retryFailed() {
    if (!last) return;
    const failed = new Set(last.summary.failed.map(({ id }) => id));
    void run(
      last.action,
      last.targets.filter(({ id }) => failed.has(id)),
    );
  }

  return {
    result: last?.summary,
    dismiss: () => setLast(null),
    retryFailed,
    confirmOrders,
    cancelOrders,
  };
}
`,"features/order/components/use-order-lines.ts":`import { useApiService } from '../../../core/pattern-runtime.js';
import type { RecordForm } from '../../../utils/use-record-form.js';
import { ProductService } from '../../product/services/product.service.js';
import type { OrderLineDto } from '../services/order.model.js';
import type { OrderFormValue } from './order-form.js';

/** A line while the user edits it. \`key\` stays with the line when others are removed. */
export interface OrderLineValue {
  readonly key: string;
  readonly productId: string | null;
  readonly quantity: number | null;
  readonly unitPrice: number | null;
}

let made = 0;
const newKey = () => 'line-' + ++made;
export const emptyLine = (): OrderLineValue => ({
  key: newKey(),
  productId: null,
  quantity: 1,
  unitPrice: 0,
});
export const lineOf = (line: OrderLineDto): OrderLineValue => ({ ...line, key: newKey() });

export const lineAmount = ({ quantity, unitPrice }: OrderLineValue) => (quantity ?? 0) * (unitPrice ?? 0);

/** The lines of an order: adding, removing and changing them. \`LinesForm\` and \`LinesTableForm\` only draw them. */
export function useOrderLines({ draft, clearErrors }: RecordForm<OrderFormValue>) {
  const products = useApiService(ProductService);
  const { value, patch } = draft;
  const { lines } = value;
  const change = (
    key: string,
    fields: Partial<OrderLineValue> | ((line: OrderLineValue) => Partial<OrderLineValue>),
  ) =>
    patch((old) => ({
      lines: old.lines.map((line) =>
        line.key === key ? { ...line, ...(typeof fields === 'function' ? fields(line) : fields) } : line,
      ),
    }));
  return {
    lines,
    total: lines.reduce((sum, line) => sum + lineAmount(line), 0),
    change,
    add: () => patch((old) => ({ lines: [...old.lines, emptyLine()] })),
    remove(key: string) {
      // The API names a line by its place. The places move now.
      clearErrors();
      patch((old) => ({ lines: old.lines.filter((line) => line.key !== key) }));
    },
    /** Choosing a product fills in its price of today. */
    async pick(key: string, productId: string | null) {
      change(key, { productId });
      if (!productId) return;
      try {
        const { price } = await products.cachedDetail(productId);
        // The user may have chosen another product meanwhile.
        change(key, (line) => (line.productId === productId ? { unitPrice: price } : {}));
      } catch {
        // The price stays as it is. The user can type it.
      }
    },
  };
}
`,"features/order/pages/create.page.tsx":`import { SdButton } from '@sdcorejs/react/components/button';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPageForm } from '@sdcorejs/react/modules/layout';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { emptyOrder, OrderForm, orderSaveReq } from '../components/order-form.js';
import { OrderService } from '../services/order.service.js';

/** Creates an order: a form in groups with a table of contents, and lines that are edited in place. */
export default function CreatePage() {
  const orders = useApiService(OrderService);
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const list = href(['order']);
  const record = useRecordForm({
    id: 'order-create',
    initial: emptyOrder,
    compare: orderSaveReq,
    save: (value) => orders.create(orderSaveReq(value)),
    onSaved(order) {
      notify.success(\`Đã tạo đơn \${order.code}.\`);
      // Back on the page of the order leads to the list, not to the form again.
      go(href(['order', order.id, 'detail']), { replace: true });
    },
  });
  return (
    <SdPageForm
      title="Tạo mới đơn hàng"
      backLink={list}
      toc
      headerRight={
        <div className="sd-pattern-actions">
          <SdButton title="Hủy" type="outline" autoId="order-cancel" onClick={() => go(list)} />
          <SdButton
            title="Tạo đơn hàng"
            prefixIcon="save"
            type="fill"
            color="primary"
            autoId="order-save"
            loading={record.saving}
            onClick={() => void record.submit()}
          />
        </div>
      }
    >
      <OrderForm record={record} />
    </SdPageForm>
  );
}
`,"features/order/pages/detail.page.tsx":`import { useState } from 'react';
import { SdBadge } from '@sdcorejs/react/components/badge';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdDataState } from '@sdcorejs/react/components/data-state';
import { SdSection, SdSectionItem } from '@sdcorejs/react/components/section';
import { SdSideDrawer } from '@sdcorejs/react/components/side-drawer';
import { SdView } from '@sdcorejs/react/components/view';
import { sdEmpty, useSdFormat } from '@sdcorejs/react/pipes';
import { SdPageDetail, useSdPageList } from '@sdcorejs/react/modules/layout';
import { useApiService } from '../../../core/pattern-runtime.js';
import { RECORD_TIMEOUT, recordOf } from '../../../core/routing/pattern-record.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { recordFailure } from '../../../utils/api-error.js';
import { useResource } from '../../../utils/use-resource.js';
import { CustomerService } from '../../customer/services/customer.service.js';
import { ApprovalSteps } from '../components/approval-steps.js';
import { LinesView } from '../components/lines-view.js';
import { OrderActions, type OrderActionsProps } from '../components/order-actions.js';
import { OrderRecord } from '../components/order-record.js';
import { orderApprovalBadge, orderStatusBadge, type OrderDto } from '../services/order.model.js';
import { OrderService } from '../services/order.service.js';

/** The detail of an order: a drawer over the list, or a page in its place, as \`detail\` of \`SdPageList\` says. */
export default function DetailPage({ id }: { id: string }) {
  if (useSdPageList()?.detail === 'drawer') return <OrderDrawer id={id} />;
  return (
    <OrderRecord id={id}>
      {(order, onChange) => <OrderPage key={id} order={order} onChange={onChange} />}
    </OrderRecord>
  );
}

const badgesOf = (order: OrderDto) => [orderStatusBadge(order.status), orderApprovalBadge(order.approval)];

/**
 * A short look at an order, with what someone who approves it has to know: its lines and why it came back. The drawer
 * opens at once and loads the order inside. Closing it leads to the list.
 */
function OrderDrawer({ id }: { id: string }) {
  const orders = useApiService(OrderService);
  const { href, go } = usePatternRouter();
  const { datetime, number } = useSdFormat();
  const [open, setOpen] = useState(true);
  const {
    state,
    value: order,
    error,
    reload,
    set,
  } = useResource(id, (signal) => recordOf(id, orders.detail(id, { signal, timeout: RECORD_TIMEOUT })));
  const failure = recordFailure(error);
  return (
    <SdSideDrawer
      open={open}
      onOpenChange={setOpen}
      width="600px"
      autoId="order-detail"
      title="Đơn hàng"
      headerLeft={
        order && (
          <span className="sd-pattern-actions">
            <span>{'Đơn hàng ' + order.code}</span>
            <SdBadge {...orderStatusBadge(order.status)} />
          </span>
        )
      }
      headerRight={
        <SdButton
          prefixIcon="open_in_full"
          tooltip="Mở trang chi tiết"
          type="text"
          autoId="order-open-page"
          onClick={() => go(href(['order', id, 'detail'], { view: 'page' }))}
        />
      }
      onClosed={() => go(href(['order']))}
      footer={order && <OrderActions order={order} onChange={set} />}
    >
      <SdDataState
        state={state === 'ready' ? 'success' : state === 'error' ? failure : 'loading'}
        retryable={failure === 'error'}
        onRetry={reload}
      >
        {order && (
          <div className="sd-pattern-stack">
            <SdSection title="Thông tin chung">
              <SdSectionItem label="Khách hàng">{order.customer}</SdSectionItem>
              <SdSectionItem label="Kênh bán">{order.channel}</SdSectionItem>
              <SdSectionItem label="Kho xuất">{order.warehouse}</SdSectionItem>
              <SdSectionItem label="Thanh toán">{order.payment}</SdSectionItem>
              <SdSectionItem label="Ngày tạo">{datetime(order.createdAt)}</SdSectionItem>
              <SdSectionItem label="Tổng tiền (₫)">{number(order.total, 0)}</SdSectionItem>
              <SdSectionItem label="Trạng thái">
                <span className="sd-pattern-actions">
                  {badgesOf(order).map((badge) => (
                    <SdBadge key={badge.type} {...badge} />
                  ))}
                </span>
              </SdSectionItem>
              {order.approval === 'rejected' && (
                <SdSectionItem label="Lý do từ chối">
                  {sdEmpty(order.approvalHistory.at(-1)?.reason)}
                </SdSectionItem>
              )}
            </SdSection>
            <LinesView lines={order.lines} />
          </div>
        )}
      </SdDataState>
    </SdSideDrawer>
  );
}

/** Everything about an order, with the steps of its approval at the side. */
function OrderPage({ order, onChange }: OrderActionsProps) {
  const customers = useApiService(CustomerService);
  const { href } = usePatternRouter();
  const { date, datetime } = useSdFormat();
  // The order keeps the name of the customer from that day. The phone number is the one of today.
  const customer = useResource(order.customerId || null, () => customers.cachedDetail(order.customerId));
  const { approval, approvalHistory } = order;
  const submitted = approvalHistory.filter(({ action }) => action === 'submit').at(-1);
  const decided = approval === 'approved' || approval === 'rejected' ? approvalHistory.at(-1) : undefined;
  const facts = [
    ['Khách hàng', order.customer],
    ['Điện thoại', customer.value?.phone],
    ['Kênh bán', order.channel],
    ['Kho xuất', order.warehouse],
    ['Thanh toán', order.payment],
    ['Ngày tạo', datetime(order.createdAt)],
    ['Ngày giao', date(order.deliveredAt)],
    ['Mã vận đơn', order.tracking],
  ];
  return (
    <SdPageDetail
      title={'Chi tiết đơn hàng #' + order.code}
      description={order.customer + ' · ' + order.channel}
      badges={badgesOf(order)}
      backLink={href(['order'])}
      headerRight={
        <div className="sd-pattern-actions">
          <OrderActions order={order} onChange={onChange} />
        </div>
      }
      aside={<ApprovalSteps order={order} />}
    >
      <div className="sd-pattern-stack">
        <SdSection title="Thông tin chung">
          <div className="sd-pattern-grid">
            {facts.map(([label, display]) => (
              <SdView key={label} label={label} display={display} />
            ))}
          </div>
        </SdSection>
        <LinesView lines={order.lines} />
        <SdSection title="Thông tin phê duyệt">
          <SdSectionItem label="Trạng thái duyệt">
            <SdBadge {...orderApprovalBadge(approval)} />
          </SdSectionItem>
          <SdSectionItem label="Người gửi duyệt">{sdEmpty(submitted?.by)}</SdSectionItem>
          <SdSectionItem label="Người duyệt">{sdEmpty(decided?.by)}</SdSectionItem>
          <SdSectionItem label="Lý do từ chối">{sdEmpty(decided?.reason)}</SdSectionItem>
          <SdSectionItem label="Ghi chú">{sdEmpty(order.note)}</SdSectionItem>
        </SdSection>
      </div>
    </SdPageDetail>
  );
}
`,"features/order/pages/list.page.tsx":`import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { PagingReq } from '@sdcorejs/utils/models';
import { SdButton } from '@sdcorejs/react/components/button';
import {
  SdTable,
  type SdTableColumn,
  type SdTableOption,
  type SdTableRef,
} from '@sdcorejs/react/components/table';
import {
  SdViewTabs,
  type SdViewTab,
  type SdViewTabCount,
} from '@sdcorejs/react/components/view-tabs';
import { useSdI18n } from '@sdcorejs/react/core';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPageList, type SdPageListDetail } from '@sdcorejs/react/modules/layout';
import { SdPermission, useSdPermission } from '@sdcorejs/react/modules/permission';
// Only in the pattern module: the drawer that turns the parts of this screen on and off. A real screen has one setup.
import { SettingsButton } from '../../../core/pattern-shell/settings/settings-button.js';
import { useApiService, usePatternSettings } from '../../../core/pattern-runtime.js';
import { queryOf, withQuery } from '../../../core/routing/pattern-address.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { ReloadAfterChanges } from '../../../services/record-changes.js';
import { BulkResult } from '../components/bulk-result.js';
import { OrderLink } from '../components/order-link.js';
import { SummaryCards } from '../components/summary-cards.js';
import { useOrderBulk } from '../components/use-order-bulk.js';
import {
  ORDER_CHANNELS,
  ORDER_PAYMENTS,
  ORDER_STATUS_OPTIONS,
  ORDER_WAREHOUSES,
  orderStatusBadge,
  type OrderCounts,
  type OrderDto,
  type OrderStatus,
} from '../services/order.model.js';
import { OrderService } from '../services/order.service.js';

/** \`SdViewTabs\` keeps the open tab under this name in the address. */
const STATUS_PARAM = 'view-order-status';

/** One tab for each status, after "Tất cả". \`meta.status\` is what the list asks for. */
const VIEWS: readonly SdViewTab<OrderDto>[] = [
  { id: 'all', label: 'Tất cả', scope: 'system', query: { filters: [] }, meta: { status: null } },
  ...ORDER_STATUS_OPTIONS.map(({ id, name }): SdViewTab<OrderDto> => ({
    id,
    label: name,
    scope: 'system',
    query: { filters: [{ field: 'status', operator: 'EQUAL', data: id }] },
    meta: { status: id },
  })),
];

const values = (items: readonly string[]) => ({
  items: items.map((value) => ({ value })),
  valueField: 'value',
  displayField: 'value',
});

/** With tabs for the status, the column has no filter for it. A field has one place to filter. */
const columnsOf = (withTabs: boolean): SdTableColumn<OrderDto>[] => [
  {
    field: 'code',
    title: 'Mã đơn',
    type: 'string',
    width: '130px',
    sortable: true,
    cell: { templateRef: ({ item }) => <OrderLink id={item.id} code={item.code} /> },
  },
  { field: 'customer', title: 'Khách hàng', type: 'string', minWidth: '180px' },
  { field: 'channel', title: 'Kênh', type: 'values', width: '130px', option: values(ORDER_CHANNELS) },
  {
    field: 'createdAt',
    title: 'Ngày tạo',
    type: 'date',
    width: '170px',
    filter: { type: 'daterange' },
    sortable: true,
  },
  { field: 'total', title: 'Tổng tiền (₫)', type: 'number', width: '130px', sortable: true },
  {
    field: 'status',
    title: 'Trạng thái',
    type: 'values',
    width: '150px',
    option: { items: ORDER_STATUS_OPTIONS, valueField: 'id', displayField: 'name' },
    useBadge: (status) => orderStatusBadge(status as OrderStatus),
    filter: withTabs ? { disabled: true } : undefined,
  },
];

export interface ListPageProps {
  child: ReactNode;
  /** Create and update are pages. The detail opens as the settings say, or as a page with \`?view=page\`. */
  detail?: SdPageListDetail;
}

export default function ListPage({ child, detail }: ListPageProps) {
  const orders = useApiService(OrderService);
  const notify = useSdNotify();
  const { t } = useSdI18n();
  const { hasPermission } = useSdPermission();
  const settings = usePatternSettings();
  const { url, href, go } = usePatternRouter();
  const table = useRef<SdTableRef<OrderDto>>(null);
  const { result, dismiss, retryFailed, confirmOrders, cancelOrders } = useOrderBulk(table);

  /** One state for the tabs, the score cards and the request. Another status reads again from the first page. */
  const [status, setStatus] = useState<OrderStatus | null>(null);
  const [counts, setCounts] = useState<OrderCounts | 'loading' | 'error'>('loading');
  const chosen = useRef(status);
  useEffect(() => {
    if (chosen.current === status) return;
    chosen.current = status;
    table.current?.reloadFirstPage();
  }, [status]);

  // An address with a status shows the tabs for this visit, without a change of the saved settings.
  const linked = queryOf(url).get(STATUS_PARAM);
  const [seenLink, setSeenLink] = useState<string | null>(null);
  const [tabsFromLink, setTabsFromLink] = useState(false);
  if (linked !== seenLink) {
    setSeenLink(linked);
    if (VIEWS.some(({ id }) => id === linked)) setTabsFromLink(true);
  }
  const showTabs = settings.tabs || tabsFromLink;
  // Turning the tabs on or off leads back to all orders.
  const [hadTabs, setHadTabs] = useState(showTabs);
  if (hadTabs !== showTabs) {
    setHadTabs(showTabs);
    if (!(showTabs && tabsFromLink)) setStatus(null);
  }
  const drawnTabs = useRef(showTabs);
  useEffect(() => {
    if (drawnTabs.current === showTabs) return;
    drawnTabs.current = showTabs;
    // The tabs are gone, but their status is still in the address. Turned on again they would open it.
    if (!showTabs && linked !== null) go(withQuery(url, { [STATUS_PARAM]: null }), { replace: true });
  }, [showTabs, linked, url, go]);

  const viewCounts = Object.fromEntries(
    VIEWS.map(({ id }): [string, SdViewTabCount] => [
      id,
      typeof counts === 'string' ? counts : counts[id as keyof OrderCounts],
    ]),
  );

  const canExport = hasPermission('PATTERN_ORDER_R_EXPORT');
  const canConfirm = hasPermission('PATTERN_ORDER_U_CONFIRM');
  const canPrint = hasPermission('PATTERN_ORDER_R_PRINT');
  const canCancel = hasPermission('PATTERN_ORDER_U_CANCEL');
  const option = useMemo<SdTableOption<OrderDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items(_: unknown, req: PagingReq<OrderDto>) {
        const filters = req.filters ?? [];
        // The numbers on tabs and cards follow the filters of the table, without the chosen status.
        orders.counts(filters).then(setCounts, () => setCounts('error'));
        return orders.list({
          ...req,
          filters: chosen.current
            ? [...filters, { field: 'status', operator: 'EQUAL', data: chosen.current }]
            : filters,
        });
      },
      sort: { enable: true },
      columns: columnsOf(showTabs),
      paginate: { pageSize: settings.pageSize, pages: [10, 20, 50] },
      selector: {
        visible: settings.selector,
        preserveSelection: true,
        actions: [
          {
            title: 'Xác nhận',
            icon: 'check',
            hidden: !canConfirm,
            click: (items) => void confirmOrders(items),
          },
          {
            title: 'In phiếu giao',
            icon: 'print',
            hidden: !canPrint,
            click: (items) => notify.info(\`Đã gửi \${items.length} phiếu giao tới máy in.\`),
          },
          {
            title: 'Hủy đơn',
            icon: 'cancel',
            color: 'error',
            hidden: !canCancel,
            click: (items) => void cancelOrders(items),
          },
        ],
      },
      reload: { visible: settings.footerButtons },
      export: settings.footerButtons && canExport ? { visible: 'EXCEL' } : undefined,
      config: { visible: settings.footerButtons },
      filter: {
        hideInlineFilter: !settings.inlineFilter || (settings.autoHide ? 'auto' : false),
        applyOn: settings.applyOn,
        search: {
          hideTerm: !settings.keyword,
          placeholder: 'Tìm theo mã đơn, khách hàng',
          containFields: ['code', 'customer'],
          // Only fields without a column. An \`invisible\` one waits in the setup of the table.
          filters: [
            ...(settings.warehouse
              ? [
                  {
                    field: 'warehouse',
                    title: 'Kho xuất',
                    type: 'values',
                    option: values(ORDER_WAREHOUSES),
                  } as const,
                ]
              : []),
            ...(settings.moreFilters
              ? ([
                  {
                    field: 'payment',
                    title: 'Thanh toán',
                    type: 'values',
                    option: values(ORDER_PAYMENTS),
                  },
                  { field: 'creator', title: 'Người tạo', type: 'string' },
                  { field: 'deliveredAt', title: 'Ngày giao', type: 'daterange' },
                  { field: 'source', title: 'Nguồn đơn', type: 'string', invisible: true },
                  { field: 'tracking', title: 'Mã vận đơn', type: 'string', invisible: true },
                  { field: 'note', title: 'Ghi chú nội bộ', type: 'string', invisible: true },
                ] as const)
              : []),
          ],
        },
      },
    }),
    [
      orders,
      notify,
      settings,
      showTabs,
      canExport,
      canConfirm,
      canPrint,
      canCancel,
      confirmOrders,
      cancelOrders,
    ],
  );

  return (
    <SdPageList
      title="Đơn hàng"
      description="Đơn bán lẻ từ mọi kênh."
      detail={detail ?? (queryOf(url).get('view') === 'page' ? 'page' : settings.detail)}
      autoCompact={settings.autoCompact}
      child={child}
      headerRight={
        <div className="sd-pattern-actions">
          <SettingsButton tabsFromLink={tabsFromLink} onTabsFromLinkChange={setTabsFromLink} />
          <SdPermission permission="PATTERN_ORDER_C_CREATE">
            <SdButton
              title="Tạo đơn hàng"
              prefixIcon="add"
              type="fill"
              color="primary"
              autoId="order-create"
              onClick={() => go(href(['order', 'create']))}
            />
          </SdPermission>
        </div>
      }
      subheader={
        showTabs && (
          <SdViewTabs
            autoId="order-status"
            syncQueryParams
            ariaLabel={t('core.module.pattern.order.status')}
            views={VIEWS}
            selectedId={status ?? 'all'}
            counts={viewCounts}
            onSdChange={(view) => setStatus((view.meta?.['status'] as OrderStatus | undefined) ?? null)}
          />
        )
      }
    >
      <ReloadAfterChanges changes={orders.changes} table={table} />
      {settings.score && (
        <SummaryCards
          counts={typeof counts === 'string' ? null : counts}
          status={status}
          onStatusChange={setStatus}
        />
      )}
      {result && <BulkResult result={result} onRetry={retryFailed} onDismiss={dismiss} />}
      <SdTable ref={table} autoId="orders" option={option} />
    </SdPageList>
  );
}
`,"features/order/pages/update.page.tsx":`import { SdButton } from '@sdcorejs/react/components/button';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPageForm } from '@sdcorejs/react/modules/layout';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { OrderForm, orderFormValue, orderSaveReq } from '../components/order-form.js';
import type { OrderDto } from '../services/order.model.js';
import { OrderService } from '../services/order.service.js';

/** Updates an order. A customer who is no longer active still shows, and an error of the API stands on its line. */
export default function UpdatePage({ order }: { order: OrderDto }) {
  const orders = useApiService(OrderService);
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const detail = href(['order', order.id, 'detail']);
  const record = useRecordForm({
    id: 'order-update',
    initial: () => orderFormValue(order),
    compare: orderSaveReq,
    save: (value) => orders.update(order.id, orderSaveReq(value)),
    onSaved() {
      notify.success('Đã cập nhật đơn hàng.');
      go(detail, { replace: true });
    },
  });
  return (
    <SdPageForm
      title={'Cập nhật đơn hàng #' + order.code}
      backLink={detail}
      toc
      headerRight={
        <div className="sd-pattern-actions">
          <SdButton title="Hủy" type="outline" autoId="order-cancel" onClick={() => go(detail)} />
          <SdButton
            title="Lưu"
            prefixIcon="save"
            type="fill"
            color="primary"
            autoId="order-save"
            loading={record.saving}
            onClick={() => void record.submit()}
          />
        </div>
      }
    >
      <OrderForm record={record} />
    </SdPageForm>
  );
}
`,"features/order/routes.tsx":`import { lazy } from 'react';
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
`,"features/order/services/order.model.ts":`import type { SdBadgeData } from '@sdcorejs/react/components/badge';
import type { PagingReq, PagingRes } from '@sdcorejs/utils/models';

export type OrderStatus = 'pending' | 'shipping' | 'done' | 'cancelled';
export type OrderApproval = 'draft' | 'submitted' | 'approved' | 'rejected';

export const ORDER_STATUS_OPTIONS = [
  { id: 'pending', name: 'Chờ xác nhận', color: 'warning' },
  { id: 'shipping', name: 'Đang giao', color: 'info' },
  { id: 'done', name: 'Hoàn tất', color: 'success' },
  { id: 'cancelled', name: 'Đã hủy', color: 'secondary' },
] satisfies { id: OrderStatus; name: string; color: SdBadgeData['color'] }[];

export const ORDER_APPROVAL_OPTIONS = [
  { id: 'draft', name: 'Nháp', color: 'secondary' },
  { id: 'submitted', name: 'Chờ duyệt', color: 'warning' },
  { id: 'approved', name: 'Đã duyệt', color: 'success' },
  { id: 'rejected', name: 'Bị từ chối', color: 'error' },
] satisfies { id: OrderApproval; name: string; color: SdBadgeData['color'] }[];

export const ORDER_CHANNELS = ['Online', 'Cửa hàng', 'Đại lý'] as const;
export const ORDER_WAREHOUSES = ['Hà Nội', 'TP.HCM', 'Đà Nẵng'] as const;
export const ORDER_PAYMENTS = ['Tiền mặt', 'Chuyển khoản', 'COD'] as const;

export interface OrderLineDto {
  readonly productId: string;
  readonly quantity: number;
  readonly unitPrice: number;
}

export interface OrderApprovalStepDto {
  readonly action: 'submit' | 'approve' | 'reject';
  readonly by: string;
  readonly at: string;
  readonly reason?: string;
}

export interface OrderDto {
  readonly id: string;
  readonly code: string;
  readonly customerId: string;
  /** Name of the customer when the order was made. It does not follow the list of customers. */
  readonly customer: string;
  readonly channel: string;
  readonly warehouse: string;
  readonly payment: string;
  readonly createdAt: string;
  readonly deliveredAt: string | null;
  /** Total amount (₫). */
  readonly total: number;
  readonly status: OrderStatus;
  readonly approval: OrderApproval;
  readonly approvalHistory: readonly OrderApprovalStepDto[];
  readonly lines: readonly OrderLineDto[];
  readonly creator: string;
  readonly source: string;
  readonly tracking: string | null;
  readonly note: string | null;
  readonly cancelReason: string | null;
}

export type OrderListReq = PagingReq<OrderDto>;
export type OrderListRes = PagingRes<OrderDto>;

/**
 * Orders by status and the revenue of the completed ones, with the filters of the list but without the chosen status.
 */
export type OrderCounts = Record<'all' | OrderStatus | 'revenue', number>;

export interface OrderSaveReq {
  readonly customerId: string;
  readonly channel: string;
  readonly warehouse: string;
  readonly payment: string;
  readonly note: string | null;
  readonly lines: readonly OrderLineDto[];
}

/** Actions that change the state of an order. \`cancel\` and \`reject\` need a reason. */
export type OrderAction = 'confirm' | 'cancel' | 'submit' | 'approve' | 'reject';

export interface OrderActionReq {
  readonly id: string;
  readonly reason?: string;
}

/** Result of an action on many orders: the API names the ones that worked and the ones that failed. */
export interface OrderBulkItemRes {
  readonly id: string;
  readonly ok: boolean;
  readonly message?: string;
}

export interface OrderBulkRes {
  readonly results: readonly OrderBulkItemRes[];
}

export function orderStatusBadge(status: OrderStatus): SdBadgeData {
  const option = ORDER_STATUS_OPTIONS.find((item) => item.id === status);
  return { type: 'round', title: option?.name ?? status, color: option?.color };
}

export function orderApprovalBadge(approval: OrderApproval): SdBadgeData {
  const option = ORDER_APPROVAL_OPTIONS.find((item) => item.id === approval);
  return { type: 'tag', title: option?.name ?? approval, color: option?.color };
}

/** Can still be changed: waiting for confirmation, and not sent for approval or rejected. */
export function canUpdateOrder(order: OrderDto): boolean {
  return order.status === 'pending' && (order.approval === 'draft' || order.approval === 'rejected');
}
`,"features/order/services/order.service.ts":`import type { Filter } from '@sdcorejs/utils/models';
import { BaseApiService } from '../../../services/base-api.service.js';
import { RecordChanges } from '../../../services/record-changes.js';
import type {
  OrderAction,
  OrderActionReq,
  OrderBulkRes,
  OrderCounts,
  OrderDto,
  OrderListReq,
  OrderListRes,
  OrderSaveReq,
} from './order.model.js';

export class OrderService extends BaseApiService {
  /** Counts what was saved or got another status: the list reads again only after a change. */
  readonly changes = new RecordChanges();

  list(req: OrderListReq): Promise<OrderListRes> {
    return this.read<OrderListRes>(this.apiUrl('orders'), { params: this.buildPagingReq(req) });
  }

  /** Orders by status for the tabs and the score cards, with the same filters as the list. */
  counts(filters: readonly Filter<OrderDto>[]): Promise<OrderCounts> {
    return this.read<OrderCounts>(this.apiUrl('orders', 'counts'), {
      params: { filters: JSON.stringify(filters) },
    });
  }

  detail(id: string, option?: { signal?: AbortSignal; timeout?: number }): Promise<OrderDto> {
    return this.read<OrderDto>(this.apiUrl('orders', id), option);
  }

  create(req: OrderSaveReq): Promise<OrderDto> {
    return this.#change(this.api.post<OrderDto>(this.apiUrl('orders'), req));
  }

  update(id: string, req: OrderSaveReq): Promise<OrderDto> {
    return this.#change(this.api.put<OrderDto>(this.apiUrl('orders', id), req));
  }

  /** Runs an action on one order. The answer is the order with its new status. */
  act(action: OrderAction, { id, ...body }: OrderActionReq): Promise<OrderDto> {
    return this.#change(this.api.post<OrderDto>(this.apiUrl('orders', id, action), body));
  }

  /**
   * Runs an action on several orders. The API has no transaction for all of them: some can succeed while others fail. Read
   * \`results\`, a request that succeeds does not mean that every order did.
   */
  bulk(action: OrderAction, items: readonly OrderActionReq[]): Promise<OrderBulkRes> {
    return this.#change(this.api.post<OrderBulkRes>(this.apiUrl('orders', 'bulk', action), { items }));
  }

  async #change<T>(request: Promise<T>): Promise<T> {
    const answer = await request;
    this.changes.add();
    return answer;
  }
}
`,"features/partner/components/use-partner-draft.ts":`import { useEffect, useState } from 'react';
import { readSessionValue, writeSessionValue } from '../../../core/session-state.js';
import type { PartnerSaveReq } from '../services/partner.model.js';

const DRAFT_KEY = 'sd-pattern.partner.draft';

/** What the steps start from. */
interface Start {
  readonly value: PartnerSaveReq;
  readonly step: number;
}

interface PartnerDraft extends Start {
  readonly savedAt: string;
}

const EMPTY: Start = {
  value: {
    code: '',
    type: 'individual',
    name: '',
    identity: '',
    representative: null,
    email: '',
    phone: '',
    address: '',
  },
  step: 0,
};

/** Forgets the draft of this tab. */
export const removePartnerDraft = () => writeSessionValue(DRAFT_KEY, undefined);

/**
 * The values and the step, kept in this browser tab: they are still there after the page is loaded again. Without a
 * storage the steps work the same, only without that.
 */
export function usePartnerDraft() {
  const [draft, setDraft] = useState(() => readSessionValue<PartnerDraft | null>(DRAFT_KEY, null));
  const start: Start = draft ?? EMPTY;
  const [value, setValue] = useState(start.value);
  const [step, setStep] = useState(start.step);
  useEffect(() => {
    if (value === start.value && step === start.step) return;
    writeSessionValue(DRAFT_KEY, { value, step, savedAt: new Date().toISOString() } satisfies PartnerDraft);
  }, [value, step, start]);
  return {
    value,
    patch: (change: Partial<PartnerSaveReq>) => setValue((old) => ({ ...old, ...change })),
    step,
    setStep,
    /** When the draft these values came from was kept. Null without one. */
    restoredAt: draft?.savedAt ?? null,
    /** Starts again without a draft. */
    discard() {
      removePartnerDraft();
      setDraft(null);
      setValue(EMPTY.value);
      setStep(EMPTY.step);
    },
  };
}
`,"features/partner/pages/create.page.tsx":`import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdInform } from '@sdcorejs/react/components/inform';
import { SdSection, SdSectionItem } from '@sdcorejs/react/components/section';
import { SdSegmentedComponent } from '@sdcorejs/react/forms/segmented';
import { SdStep, SdStepper } from '@sdcorejs/react/components/stepper';
import { SdInput } from '@sdcorejs/react/forms/input';
import { useSdForm } from '@sdcorejs/react/forms/models';
import { useSdFormat } from '@sdcorejs/react/pipes';
import { useSdConfirm } from '@sdcorejs/react/services/confirm';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPage } from '@sdcorejs/react/modules/layout';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { apiErrorMessage, apiFieldErrors } from '../../../utils/api-error.js';
import { focusFirstInvalid } from '../../../utils/focus-first-invalid.js';
import { removePartnerDraft, usePartnerDraft } from '../components/use-partner-draft.js';
import { PARTNER_TYPE_OPTIONS, type PartnerSaveReq } from '../services/partner.model.js';
import { PartnerService } from '../services/partner.service.js';

/** What the API gets: a clean code, and a representative only for a company. */
const saveReqOf = (value: PartnerSaveReq): PartnerSaveReq => ({
  ...value,
  code: value.code.trim().toUpperCase(),
  representative: value.type === 'business' ? (value.representative ?? '') : null,
});

/** A step without one of its values. The fields of a step that is not open yet cannot say it themselves. */
const lacks = ({ code, type, name, identity, representative, email, phone }: PartnerSaveReq) => [
  !code,
  !name || !identity || (type === 'business' && !representative),
  !email || !phone,
];

/**
 * Steps from top to bottom: a narrow page with the buttons of the steps in its footer. The second step depends on the
 * kind of partner. The API checks the code before the first step is left. Every change is kept as a draft.
 */
export default function CreatePage() {
  const partners = useApiService(PartnerService);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const { datetime } = useSdFormat();
  const { value, patch, step, setStep, restoredAt, discard } = usePartnerDraft();
  const host = useRef<HTMLDivElement>(null);
  /** Another round draws the steps again, without the errors of the fields before. */
  const [round, setRound] = useState(0);
  const [codeError, setCodeError] = useState<string>();
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);

  // One form for each step: a step with an error does not let the user go on.
  const kind = useSdForm();
  const identity = useSdForm();
  const contact = useSdForm();
  const forms = [kind, identity, contact];
  const missing = lacks(value);
  const controls = forms.map((form, index) => ({
    get invalid() {
      return !!missing[index] || form.invalid;
    },
  }));
  const business = value.type === 'business';
  const summary = saveReqOf(value);

  async function codeAvailable(): Promise<boolean> {
    setChecking(true);
    try {
      const { available } = await partners.checkCode(summary.code);
      if (!available) refuseCode(\`Mã \${summary.code} đã được dùng.\`);
      return available;
    } catch (error) {
      notify.error(apiErrorMessage(error, 'Không kiểm tra được mã. Thử lại.'));
      return false;
    } finally {
      setChecking(false);
    }
  }

  function refuseCode(message: string) {
    flushSync(() => {
      setCodeError(message);
      setStep(0);
    });
    focusFirstInvalid(host.current);
  }

  async function next() {
    if (controls[step]?.invalid) {
      flushSync(() => forms[step]?.markAllAsTouched());
      focusFirstInvalid(host.current);
      return;
    }
    if (step === 0 && !(await codeAvailable())) return;
    setStep(step + 1);
  }

  async function save() {
    if (saving) return;
    setSaving(true);
    try {
      const partner = await partners.create(summary);
      removePartnerDraft();
      notify.success(\`Đã tạo đối tác \${partner.code}.\`);
      go(href([]));
    } catch (error) {
      const { code } = apiFieldErrors(error);
      // Somebody took the code meanwhile: back to its step, with the values of the other steps.
      if (code) refuseCode(code);
      else
        notify.error(apiErrorMessage(error, 'Không tạo được đối tác. Dữ liệu vẫn được giữ trong bản nháp.'));
    } finally {
      setSaving(false);
    }
  }

  async function startAgain() {
    try {
      await confirm.confirm('Xóa bản nháp và nhập lại từ đầu?', {
        title: 'Bỏ nháp',
        yesTitle: 'Bỏ nháp',
        noTitle: 'Giữ lại',
        yesButtonColor: 'warning',
      });
    } catch {
      return;
    }
    setCodeError(undefined);
    setRound((old) => old + 1);
    discard();
  }

  return (
    <SdPage
      title="Tạo đối tác"
      description="Đối tác cá nhân hoặc doanh nghiệp."
      backLink={href([])}
      width="narrow"
      footerLeft={
        <SdButton
          title="Quay lại"
          type="outline"
          autoId="partner-previous"
          disabled={step === 0 || saving}
          onClick={() => setStep(step - 1)}
        />
      }
      footerRight={
        step < 3 ? (
          <SdButton
            title="Tiếp tục"
            type="fill"
            color="primary"
            autoId="partner-next"
            loading={checking}
            onClick={() => void next()}
          />
        ) : (
          <SdButton
            title="Tạo đối tác"
            type="fill"
            color="primary"
            autoId="partner-save"
            loading={saving}
            onClick={() => void save()}
          />
        )
      }
    >
      <div ref={host} className="sd-pattern-stack">
        {restoredAt && (
          <SdInform
            color="info"
            autoId="partner-draft"
            description={\`Đã khôi phục bản nháp lưu lúc \${datetime(restoredAt)}.\`}
            actionLabel="Bỏ nháp"
            onAction={() => void startAgain()}
          />
        )}
        <SdStepper
          key={round}
          linear
          orientation="vertical"
          autoId="partner-steps"
          selectedIndex={step}
          onSelectedIndexChange={setStep}
        >
          <SdStep label="Loại và mã đối tác" stepControl={controls[0]}>
            <div className="sd-pattern-fields" data-flush="">
              <div>
                <SdSegmentedComponent
                  ariaLabel="Loại đối tác"
                  autoId="partner-type"
                  items={PARTNER_TYPE_OPTIONS}
                  model={value.type}
                  onSdChange={(type) => patch({ type: type === 'business' ? 'business' : 'individual' })}
                />
              </div>
              <SdInput
                form={kind}
                name="code"
                label="Mã đối tác"
                autoId="partner-code"
                model={value.code}
                onModelChange={(code) => {
                  setCodeError(undefined);
                  patch({ code: code ?? '' });
                }}
                inlineError={codeError}
                maxlength={20}
                required
              />
            </div>
          </SdStep>
          <SdStep label={business ? 'Thông tin doanh nghiệp' : 'Thông tin cá nhân'} stepControl={controls[1]}>
            <div className="sd-pattern-fields" data-flush="">
              <SdInput
                form={identity}
                name="name"
                label={business ? 'Tên doanh nghiệp' : 'Họ và tên'}
                autoId="partner-name"
                model={value.name}
                onModelChange={(name) => patch({ name: name ?? '' })}
                required
              />
              <SdInput
                form={identity}
                name="identity"
                label={business ? 'Mã số thuế' : 'Số CCCD'}
                autoId="partner-identity"
                model={value.identity}
                onModelChange={(number) => patch({ identity: number ?? '' })}
                maxlength={business ? 14 : 12}
                required
              />
              {business && (
                <SdInput
                  form={identity}
                  name="representative"
                  label="Người đại diện"
                  autoId="partner-representative"
                  model={value.representative}
                  onModelChange={(representative) => patch({ representative: representative ?? '' })}
                  required
                />
              )}
            </div>
          </SdStep>
          <SdStep label="Liên hệ" stepControl={controls[2]}>
            <div className="sd-pattern-fields" data-flush="">
              <SdInput
                form={contact}
                name="email"
                label="Email"
                autoId="partner-email"
                model={value.email}
                onModelChange={(email) => patch({ email: email ?? '' })}
                pattern="EMAIL"
                required
              />
              <SdInput
                form={contact}
                name="phone"
                label="Điện thoại"
                autoId="partner-phone"
                model={value.phone}
                onModelChange={(phone) => patch({ phone: phone ?? '' })}
                maxlength={15}
                required
              />
              <SdInput
                form={contact}
                name="address"
                label="Địa chỉ"
                autoId="partner-address"
                model={value.address}
                onModelChange={(address) => patch({ address: address ?? '' })}
                maxlength={200}
              />
            </div>
          </SdStep>
          <SdStep label="Xác nhận">
            <SdSection title="Kiểm tra lại">
              <SdSectionItem label="Mã đối tác">{summary.code}</SdSectionItem>
              <SdSectionItem label="Loại">{business ? 'Doanh nghiệp' : 'Cá nhân'}</SdSectionItem>
              <SdSectionItem label="Tên">{summary.name}</SdSectionItem>
              <SdSectionItem label={business ? 'Mã số thuế' : 'Số CCCD'}>{summary.identity}</SdSectionItem>
              {business && <SdSectionItem label="Người đại diện">{summary.representative}</SdSectionItem>}
              <SdSectionItem label="Email">{summary.email}</SdSectionItem>
              <SdSectionItem label="Điện thoại">{summary.phone}</SdSectionItem>
            </SdSection>
          </SdStep>
        </SdStepper>
      </div>
    </SdPage>
  );
}
`,"features/partner/routes.tsx":`import { lazy } from 'react';
import { PatternRedirect, type PatternRoute } from '../../core/routing/pattern-route.js';

const CreatePage = lazy(() => import('./pages/create.page.js'));

export const routes: readonly PatternRoute[] = [
  { path: '', render: () => <PatternRedirect to={['partner', 'create']} /> },
  { path: 'create', permission: 'PATTERN_PARTNER_C_CREATE', render: () => <CreatePage /> },
];
`,"features/partner/services/partner.model.ts":`export type PartnerType = 'individual' | 'business';

export const PARTNER_TYPE_OPTIONS = [
  { value: 'individual', label: 'Cá nhân' },
  { value: 'business', label: 'Doanh nghiệp' },
] satisfies { value: PartnerType; label: string }[];

export interface PartnerDto {
  readonly id: string;
  readonly code: string;
  readonly type: PartnerType;
  readonly name: string;
  /** Identity card of a person or tax number of a company. */
  readonly identity: string;
  readonly representative: string | null;
  readonly email: string;
  readonly phone: string;
  readonly address: string;
}

export interface PartnerSaveReq {
  readonly code: string;
  readonly type: PartnerType;
  readonly name: string;
  readonly identity: string;
  readonly representative: string | null;
  readonly email: string;
  readonly phone: string;
  readonly address: string;
}
`,"features/partner/services/partner.service.ts":`import { BaseApiService } from '../../../services/base-api.service.js';
import type { PartnerDto, PartnerSaveReq } from './partner.model.js';

export class PartnerService extends BaseApiService {
  /** Whether nobody uses this code yet. Asked when the step of the code is left. The API checks again while it saves. */
  checkCode(code: string): Promise<{ available: boolean }> {
    return this.read<{ available: boolean }>(this.apiUrl('partners', 'check-code'), { params: { code } });
  }

  create(req: PartnerSaveReq): Promise<PartnerDto> {
    return this.api.post<PartnerDto>(this.apiUrl('partners'), req);
  }
}
`,"features/product/components/general-information-form.tsx":`import { SdSection } from '@sdcorejs/react/components/section';
import { SdInput } from '@sdcorejs/react/forms/input';
import { SdInputNumber } from '@sdcorejs/react/forms/input-number';
import type { RecordForm } from '../../../utils/use-record-form.js';
import type { ProductSaveReq } from '../services/product.model.js';
import { ProductStatusSelect } from './product-status-select.js';

export interface GeneralInformationFormProps {
  record: RecordForm<ProductSaveReq>;
  /** The code of a product stays what it was when it was created. */
  editing?: boolean;
}

/** The part "Thông tin chung" of the product form, for create and update. */
export function GeneralInformationForm({ record, editing }: GeneralInformationFormProps) {
  const { form, draft, errors } = record;
  const { value, patch } = draft;
  return (
    <SdSection title="Thông tin chung">
      <div className="sd-pattern-grid">
        <SdInput
          form={form}
          name="code"
          label="Mã sản phẩm"
          autoId="product-code"
          model={value.code}
          onModelChange={(code) => patch({ code: code ?? '' })}
          disabled={editing}
          inlineError={errors['code']}
          maxlength={20}
          required
        />
        <SdInput
          form={form}
          name="name"
          label="Tên sản phẩm"
          autoId="product-name"
          model={value.name}
          onModelChange={(name) => patch({ name: name ?? '' })}
          inlineError={errors['name']}
          maxlength={100}
          required
        />
        <SdInput
          form={form}
          name="unit"
          label="Đơn vị tính"
          autoId="product-unit"
          model={value.unit}
          onModelChange={(unit) => patch({ unit: unit ?? '' })}
          maxlength={20}
        />
        <SdInputNumber
          form={form}
          name="price"
          label="Giá bán (₫)"
          autoId="product-price"
          type="positive"
          precision={0}
          model={value.price}
          onModelChange={(price) => patch({ price })}
          inlineError={errors['price']}
          required
        />
        <ProductStatusSelect form={form} model={value.status} onModelChange={(status) => patch({ status })} />
      </div>
    </SdSection>
  );
}
`,"features/product/components/product-record.tsx":`import type { ReactNode } from 'react';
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
`,"features/product/components/product-select.tsx":`import { useMemo } from 'react';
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
  /** Error of the API for this field, for example \`lines.0.productId\`. */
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
`,"features/product/components/product-status-select.tsx":`import type { SdForm } from '@sdcorejs/react/forms/models';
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
`,"features/product/pages/create.page.tsx":`import { SdButton } from '@sdcorejs/react/components/button';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPageForm } from '@sdcorejs/react/modules/layout';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { GeneralInformationForm } from '../components/general-information-form.js';
import type { ProductSaveReq } from '../services/product.model.js';
import { ProductService } from '../services/product.service.js';

const EMPTY: ProductSaveReq = { code: '', name: '', unit: 'Cái', price: 0, status: 'active' };

export default function CreatePage() {
  const products = useApiService(ProductService);
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const list = href(['product']);
  const record = useRecordForm({
    id: 'product-create',
    initial: EMPTY,
    save: (value) => products.create(value),
    onSaved(product) {
      notify.success(\`Đã tạo sản phẩm \${product.code}.\`);
      // Back on the page of the product leads to the list, not to the form again.
      go(href(['product', product.id, 'detail']), { replace: true });
    },
  });
  const { host, saving, submit } = record;
  return (
    <SdPageForm
      title="Tạo mới sản phẩm"
      backLink={list}
      headerRight={
        <div className="sd-pattern-actions">
          <SdButton title="Hủy" type="outline" autoId="product-cancel" onClick={() => go(list)} />
          <SdButton
            title="Tạo sản phẩm"
            prefixIcon="save"
            type="fill"
            color="primary"
            autoId="product-save"
            loading={saving}
            onClick={() => void submit()}
          />
        </div>
      }
    >
      <div ref={host} className="sd-pattern-stack">
        <GeneralInformationForm record={record} />
      </div>
    </SdPageForm>
  );
}
`,"features/product/pages/detail.page.tsx":`import { SdButton } from '@sdcorejs/react/components/button';
import { SdSection } from '@sdcorejs/react/components/section';
import { SdView } from '@sdcorejs/react/components/view';
import { useSdFormat } from '@sdcorejs/react/pipes';
import { SdPageDetail } from '@sdcorejs/react/modules/layout';
import { SdPermission } from '@sdcorejs/react/modules/permission';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { productStatusBadge, type ProductDto } from '../services/product.model.js';

/** The product is read before the page opens: see \`ProductRecord\`. */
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
`,"features/product/pages/list.page.tsx":`import { useMemo, useRef, type ReactNode } from 'react';
import { SdButton, SdButtonItem } from '@sdcorejs/react/components/button';
import { SdTable, type SdTableOption, type SdTableRef } from '@sdcorejs/react/components/table';
import { SdHref } from '@sdcorejs/react/directives';
import { SdPageList } from '@sdcorejs/react/modules/layout';
import { SdPermission, useSdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { ReloadAfterChanges } from '../../../services/record-changes.js';
import {
  PRODUCT_STATUS_OPTIONS,
  productStatusBadge,
  type ProductDto,
  type ProductStatus,
} from '../services/product.model.js';
import { ProductService } from '../services/product.service.js';

/** \`child\` is the page of a product, or the one that creates it. */
export default function ListPage({ child }: { child: ReactNode }) {
  const products = useApiService(ProductService);
  const { hasPermission } = useSdPermission();
  const { href, go } = usePatternRouter();
  const table = useRef<SdTableRef<ProductDto>>(null);
  const canOpenDetail = hasPermission('PATTERN_PRODUCT_R_DETAIL');

  const option = useMemo<SdTableOption<ProductDto>>(
    () => ({
      type: 'server',
      rowKey: 'id',
      items: (_, req) => products.list(req),
      sort: { enable: true },
      filter: {
        search: { containFields: ['code', 'name'], placeholder: 'Tìm theo mã hoặc tên sản phẩm' },
      },
      columns: [
        {
          field: 'code',
          title: 'Mã sản phẩm',
          type: 'string',
          width: '160px',
          sortable: true,
          cell: {
            templateRef: ({ item }) =>
              canOpenDetail ? (
                <SdHref url={href(['product', item.id, 'detail'])}>{item.code}</SdHref>
              ) : (
                item.code
              ),
          },
        },
        { field: 'name', title: 'Tên sản phẩm', type: 'string', minWidth: '240px', sortable: true },
        { field: 'unit', title: 'Đơn vị tính', type: 'string', width: '140px' },
        { field: 'price', title: 'Giá bán (₫)', type: 'number', width: '150px', sortable: true },
        {
          field: 'status',
          title: 'Trạng thái',
          type: 'values',
          width: '180px',
          option: { items: PRODUCT_STATUS_OPTIONS, valueField: 'id', displayField: 'name' },
          useBadge: (status) => productStatusBadge(status as ProductStatus),
        },
      ],
    }),
    [products, href, canOpenDetail],
  );

  return (
    <SdPageList
      title="Sản phẩm"
      description="Danh mục sản phẩm đang kinh doanh."
      child={child}
      headerRight={
        <div className="sd-pattern-actions">
          <SdPermission permission="PATTERN_PRODUCT_R_MENU">
            <SdButton title="Nhập/Xuất" suffixIcon="expand_more" type="outline" autoId="product-data-menu">
              {hasPermission('PATTERN_PRODUCT_C_IMPORT') && (
                <SdButtonItem prefixIcon="upload" onClick={() => go(href(['import']))}>
                  Nhập dữ liệu
                </SdButtonItem>
              )}
              {hasPermission('PATTERN_PRODUCT_R_EXPORT') && (
                <SdButtonItem prefixIcon="download" onClick={() => void table.current?.exportExcel()}>
                  Xuất dữ liệu
                </SdButtonItem>
              )}
            </SdButton>
          </SdPermission>
          <SdPermission permission="PATTERN_PRODUCT_C_CREATE">
            <SdButton
              title="Tạo mới"
              prefixIcon="add"
              type="fill"
              color="primary"
              autoId="product-create"
              onClick={() => go(href(['product', 'create']))}
            />
          </SdPermission>
        </div>
      }
    >
      <ReloadAfterChanges changes={products.changes} table={table} />
      <SdTable ref={table} autoId="product-list" option={option} />
    </SdPageList>
  );
}
`,"features/product/pages/update.page.tsx":`import { SdButton } from '@sdcorejs/react/components/button';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPageForm } from '@sdcorejs/react/modules/layout';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import { GeneralInformationForm } from '../components/general-information-form.js';
import type { ProductDto, ProductSaveReq } from '../services/product.model.js';
import { ProductService } from '../services/product.service.js';

const saveReq = ({ code, name, unit, price, status }: ProductDto): ProductSaveReq => ({
  code,
  name,
  unit,
  price,
  status,
});

export default function UpdatePage({ product }: { product: ProductDto }) {
  const products = useApiService(ProductService);
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const detail = href(['product', product.id, 'detail']);
  const record = useRecordForm({
    id: 'product-update',
    initial: () => saveReq(product),
    save: (value) => products.update(product.id, value),
    onSaved() {
      notify.success('Đã cập nhật sản phẩm.');
      go(detail, { replace: true });
    },
  });
  const { host, saving, submit } = record;
  return (
    <SdPageForm
      title={'Cập nhật sản phẩm #' + product.code}
      backLink={detail}
      headerRight={
        <div className="sd-pattern-actions">
          <SdButton title="Hủy" type="outline" autoId="product-cancel" onClick={() => go(detail)} />
          <SdButton
            title="Lưu"
            prefixIcon="save"
            type="fill"
            color="primary"
            autoId="product-save"
            loading={saving}
            onClick={() => void submit()}
          />
        </div>
      }
    >
      <div ref={host} className="sd-pattern-stack">
        <GeneralInformationForm record={record} editing />
      </div>
    </SdPageForm>
  );
}
`,"features/product/routes.tsx":`import { lazy } from 'react';
import type { PatternRoute } from '../../core/routing/pattern-route.js';
import { ProductRecord } from './components/product-record.js';

const ListPage = lazy(() => import('./pages/list.page.js'));
const CreatePage = lazy(() => import('./pages/create.page.js'));
const DetailPage = lazy(() => import('./pages/detail.page.js'));
const UpdatePage = lazy(() => import('./pages/update.page.js'));

/** Detail, create and update take the place of the list. It keeps its filters, its page and its scroll position. */
export const routes: readonly PatternRoute[] = [
  {
    path: '',
    permission: 'PATTERN_PRODUCT_R_LIST',
    render: ({ child }) => <ListPage child={child} />,
    children: [
      {
        path: 'create',
        permission: 'PATTERN_PRODUCT_C_CREATE',
        render: () => <CreatePage />,
      },
      {
        path: ':id/detail',
        permission: 'PATTERN_PRODUCT_R_DETAIL',
        render: ({ params: { id = '' } }) => (
          <ProductRecord id={id}>{(product) => <DetailPage product={product} />}</ProductRecord>
        ),
      },
      {
        path: ':id/update',
        permission: 'PATTERN_PRODUCT_U_UPDATE',
        render: ({ params: { id = '' } }) => (
          <ProductRecord id={id}>{(product) => <UpdatePage key={id} product={product} />}</ProductRecord>
        ),
      },
    ],
  },
];
`,"features/product/services/product.model.ts":`import type { SdBadgeData } from '@sdcorejs/react/components/badge';
import type { PagingReq, PagingRes } from '@sdcorejs/utils/models';

export type ProductStatus = 'active' | 'inactive';

export const PRODUCT_STATUS_OPTIONS = [
  { id: 'active', name: 'Đang hoạt động', color: 'success' },
  { id: 'inactive', name: 'Ngừng hoạt động', color: 'secondary' },
] satisfies { id: ProductStatus; name: string; color: SdBadgeData['color'] }[];

export interface ProductDto {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly status: ProductStatus;
  /** Unit of measure. */
  readonly unit: string;
  /** Price (₫). */
  readonly price: number;
}

/** \`pageNumber\` starts at 0. */
export type ProductListReq = PagingReq<ProductDto>;
export type ProductListRes = PagingRes<ProductDto>;

export interface ProductSaveReq {
  readonly code: string;
  readonly name: string;
  readonly status: ProductStatus;
  readonly unit: string;
  /** Null while its field is empty. The form does not save then. */
  readonly price: number | null;
}

/** Badge next to the title of the detail. */
export function productStatusBadge(status: ProductStatus): SdBadgeData {
  const option = PRODUCT_STATUS_OPTIONS.find((item) => item.id === status);
  return { type: 'round', title: option?.name ?? status, color: option?.color };
}
`,"features/product/services/product.service.ts":`import { BaseApiService } from '../../../services/base-api.service.js';
import { RecordCache } from '../../../services/record-cache.js';
import { RecordChanges } from '../../../services/record-changes.js';
import type { ProductDto, ProductListReq, ProductListRes, ProductSaveReq } from './product.model.js';

export class ProductService extends BaseApiService {
  /** Counts the saved records: the list reads again when the user comes back to it. */
  readonly changes = new RecordChanges();
  /** Records by ID for relations and for the chosen value of \`ProductSelect\`. */
  readonly #details = new RecordCache((id: string) => this.detail(id));

  list(req: ProductListReq): Promise<ProductListRes> {
    return this.read<ProductListRes>(this.apiUrl('products'), { params: this.buildPagingReq(req) });
  }

  detail(id: string, option?: { signal?: AbortSignal; timeout?: number }): Promise<ProductDto> {
    return this.read<ProductDto>(this.apiUrl('products', id), option);
  }

  /** \`detail(id)\`, kept for as long as the screens are open. */
  cachedDetail(id: string): Promise<ProductDto> {
    return this.#details.get(id);
  }

  async create(req: ProductSaveReq): Promise<ProductDto> {
    const product = await this.api.post<ProductDto>(this.apiUrl('products'), req);
    this.changes.add();
    return product;
  }

  async update(id: string, req: ProductSaveReq): Promise<ProductDto> {
    const product = await this.api.put<ProductDto>(this.apiUrl('products', id), req);
    this.#details.delete(id);
    this.changes.add();
    return product;
  }
}
`,"features/settings/pages/update.page.tsx":`import { useState } from 'react';
import { SdButton } from '@sdcorejs/react/components/button';
import { SdSection } from '@sdcorejs/react/components/section';
import { SdInput } from '@sdcorejs/react/forms/input';
import { SdInputNumber } from '@sdcorejs/react/forms/input-number';
import { SdSelect } from '@sdcorejs/react/forms/select';
import { SdSwitch } from '@sdcorejs/react/forms/switch';
import { useSdFormat } from '@sdcorejs/react/pipes';
import { useSdNotify } from '@sdcorejs/react/services/notify';
import { SdPageForm } from '@sdcorejs/react/modules/layout';
import { useSdPermission } from '@sdcorejs/react/modules/permission';
import { useApiService } from '../../../core/pattern-runtime.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import type { SettingsDto, SettingsSaveReq } from '../services/settings.model.js';
import { SettingsService } from '../services/settings.service.js';

const CURRENCIES = [
  { value: 'VND', label: 'Việt Nam đồng (VND)' },
  { value: 'USD', label: 'Đô la Mỹ (USD)' },
];

const settingsFormValue = ({
  storeName,
  hotline,
  address,
  currency,
  orderPrefix,
  autoConfirm,
  lowStockThreshold,
  emailNotify,
  smsNotify,
  notifyEmail,
  sessionMinutes,
  twoFactor,
}: SettingsDto): SettingsSaveReq => ({
  storeName,
  hotline,
  address,
  currency,
  orderPrefix,
  autoConfirm,
  lowStockThreshold,
  emailNotify,
  smsNotify,
  notifyEmail,
  sessionMinutes,
  twoFactor,
});

/**
 * The settings of the store: one record in several groups, with a table of contents. The page stays open after a save and
 * says in its footer whether everything is saved. A role that may only look sees the values without fields.
 */
export default function UpdatePage({ settings }: { settings: SettingsDto }) {
  const service = useApiService(SettingsService);
  const notify = useSdNotify();
  const { datetime } = useSdFormat();
  const viewed = !useSdPermission().hasPermission('PATTERN_SETTINGS_U_UPDATE');
  const [savedAt, setSavedAt] = useState(settings.updatedAt);
  const record = useRecordForm({
    id: 'settings',
    initial: () => settingsFormValue(settings),
    save: (value) => service.update(value),
    onSaved({ updatedAt }) {
      setSavedAt(updatedAt);
      notify.success('Đã lưu cài đặt.');
    },
    failure: 'Không thể lưu. Thay đổi vẫn được giữ.',
  });
  const { form, errors, draft, host, saving, submit } = record;
  const { value, patch, dirty } = draft;
  return (
    <SdPageForm
      title="Cài đặt cửa hàng"
      description="Áp dụng cho mọi chi nhánh."
      toc
      headerRight={
        !viewed && (
          <SdButton
            title="Lưu"
            prefixIcon="save"
            type="fill"
            color="primary"
            autoId="settings-save"
            loading={saving}
            onClick={() => void submit()}
          />
        )
      }
      footerLeft={
        <span className="sd-pattern-note" role="status" data-autoid="settings-save-state">
          {dirty ? 'Có thay đổi chưa lưu' : \`Đã lưu lúc \${datetime(savedAt)}\`}
        </span>
      }
    >
      <div ref={host} className="sd-pattern-stack">
        <SdSection title="Thông tin cửa hàng">
          <div className="sd-pattern-grid">
            <SdInput
              form={form}
              name="storeName"
              label="Tên cửa hàng"
              autoId="settings-store-name"
              model={value.storeName}
              onModelChange={(storeName) => patch({ storeName: storeName ?? '' })}
              viewed={viewed}
              inlineError={errors['storeName']}
              required
            />
            <SdInput
              form={form}
              name="hotline"
              label="Hotline"
              model={value.hotline}
              onModelChange={(hotline) => patch({ hotline: hotline ?? '' })}
              viewed={viewed}
            />
            <div className="sd-pattern-grid__wide">
              <SdInput
                form={form}
                name="address"
                label="Địa chỉ"
                model={value.address}
                onModelChange={(address) => patch({ address: address ?? '' })}
                viewed={viewed}
              />
            </div>
          </div>
        </SdSection>
        <SdSection title="Bán hàng">
          <div className="sd-pattern-grid">
            <SdSelect
              form={form}
              name="currency"
              label="Tiền tệ"
              items={CURRENCIES}
              valueField="value"
              displayField="label"
              clearable={false}
              model={value.currency}
              onModelChange={(currency) => patch({ currency: String(currency ?? '') })}
              viewed={viewed}
            />
            <SdInput
              form={form}
              name="orderPrefix"
              label="Tiền tố mã đơn"
              autoId="settings-order-prefix"
              model={value.orderPrefix}
              onModelChange={(orderPrefix) => patch({ orderPrefix: orderPrefix ?? '' })}
              viewed={viewed}
              inlineError={errors['orderPrefix']}
              maxlength={5}
              required
            />
            <SdInputNumber
              form={form}
              name="lowStockThreshold"
              label="Ngưỡng cảnh báo tồn kho"
              type="positive"
              precision={0}
              model={value.lowStockThreshold}
              onModelChange={(lowStockThreshold) => patch({ lowStockThreshold: lowStockThreshold ?? null })}
              viewed={viewed}
            />
            <SdSwitch
              form={form}
              name="autoConfirm"
              label="Tự xác nhận đơn online"
              model={value.autoConfirm}
              onModelChange={(autoConfirm) => patch({ autoConfirm: !!autoConfirm })}
              disabled={viewed}
            />
          </div>
        </SdSection>
        <SdSection title="Thông báo">
          <div className="sd-pattern-grid">
            <SdSwitch
              form={form}
              name="emailNotify"
              label="Gửi email"
              model={value.emailNotify}
              onModelChange={(emailNotify) => patch({ emailNotify: !!emailNotify })}
              disabled={viewed}
            />
            <SdSwitch
              form={form}
              name="smsNotify"
              label="Gửi SMS"
              model={value.smsNotify}
              onModelChange={(smsNotify) => patch({ smsNotify: !!smsNotify })}
              disabled={viewed}
            />
            <div className="sd-pattern-grid__wide">
              <SdInput
                form={form}
                name="notifyEmail"
                label="Email nhận thông báo"
                model={value.notifyEmail}
                onModelChange={(notifyEmail) => patch({ notifyEmail: notifyEmail ?? '' })}
                pattern="EMAIL"
                viewed={viewed}
                required={value.emailNotify}
              />
            </div>
          </div>
        </SdSection>
        <SdSection title="Bảo mật">
          <div className="sd-pattern-grid">
            <SdInputNumber
              form={form}
              name="sessionMinutes"
              label="Hết phiên sau (phút)"
              autoId="settings-session"
              type="positive"
              precision={0}
              model={value.sessionMinutes}
              onModelChange={(sessionMinutes) => patch({ sessionMinutes: sessionMinutes ?? null })}
              viewed={viewed}
              inlineError={errors['sessionMinutes']}
              required
            />
            <SdSwitch
              form={form}
              name="twoFactor"
              label="Xác thực hai bước"
              model={value.twoFactor}
              onModelChange={(twoFactor) => patch({ twoFactor: !!twoFactor })}
              disabled={viewed}
            />
          </div>
        </SdSection>
      </div>
    </SdPageForm>
  );
}
`,"features/settings/routes.tsx":`import { lazy } from 'react';
import { useApiService } from '../../core/pattern-runtime.js';
import { PatternRecord, RECORD_TIMEOUT } from '../../core/routing/pattern-record.js';
import type { PatternRoute } from '../../core/routing/pattern-route.js';
import { SettingsService } from './services/settings.service.js';

const UpdatePage = lazy(() => import('./pages/update.page.js'));

function SettingsRecord() {
  const service = useApiService(SettingsService);
  return (
    <PatternRecord
      recordKey="settings"
      load={(signal) => service.detail({ signal, timeout: RECORD_TIMEOUT })}
    >
      {(settings) => <UpdatePage settings={settings} />}
    </PatternRecord>
  );
}

/** One record: the address opens the page that updates it. */
export const routes: readonly PatternRoute[] = [
  { path: '', permission: 'PATTERN_SETTINGS_R_DETAIL', render: () => <SettingsRecord /> },
];
`,"features/settings/services/settings.model.ts":`/** The settings of the store: one record, without a list. */
export interface SettingsDto {
  readonly storeName: string;
  readonly hotline: string;
  readonly address: string;
  readonly currency: string;
  readonly orderPrefix: string;
  readonly autoConfirm: boolean;
  /** Null: no warning about the stock. */
  readonly lowStockThreshold: number | null;
  readonly emailNotify: boolean;
  readonly smsNotify: boolean;
  readonly notifyEmail: string;
  /** Null only while the user types. */
  readonly sessionMinutes: number | null;
  readonly twoFactor: boolean;
  readonly updatedAt: string;
}

export type SettingsSaveReq = Omit<SettingsDto, 'updatedAt'>;
`,"features/settings/services/settings.service.ts":`import { BaseApiService } from '../../../services/base-api.service.js';
import type { SettingsDto, SettingsSaveReq } from './settings.model.js';

export class SettingsService extends BaseApiService {
  detail(option?: { signal?: AbortSignal; timeout?: number }): Promise<SettingsDto> {
    return this.read<SettingsDto>(this.apiUrl('settings'), option);
  }

  update(req: SettingsSaveReq): Promise<SettingsDto> {
    return this.api.put<SettingsDto>(this.apiUrl('settings'), req);
  }
}
`};export{e as PATTERN_SOURCE};