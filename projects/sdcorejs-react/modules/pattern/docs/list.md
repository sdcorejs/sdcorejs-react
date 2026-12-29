# List

Danh sách có bảng: `SdPageList` + `SdTable`. Route mẫu: `/pattern/product` (đơn giản), `/pattern/order` (tab, score card, chọn nhiều, tác vụ hàng loạt), `/pattern/customer` (score card lọc), `/pattern/category` (bảng cây).

## Khi nào dùng / khi nào không

- Dùng cho màn có một bảng chính: tìm, lọc, phân trang, mở chi tiết.
- Danh sách và chi tiết cần cạnh nhau để xử lý nhanh từng mục: dùng [split](split.md).
- Một bản ghi duy nhất (cài đặt): dùng [form](form.md), không dựng danh sách một dòng.

## Code mẫu

Danh sách đơn giản: ô từ khóa, filter dưới cột, mã là link theo quyền, header có menu Nhập/Xuất và Tạo mới.

<!-- @source features/product/pages/list.page.tsx -->
```tsx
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

/** `child` is the page of a product, or the one that creates it. */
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
```

Trang chi tiết, tạo và cập nhật là route con của danh sách và vào `SdPageList` qua `child`, nên quay lại vẫn giữ bộ lọc, trang và vị trí cuộn:

<!-- @source features/product/routes.tsx -->
```tsx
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
```

Tab, score card và request dùng chung một state. Khi trạng thái đổi, bảng tải lại từ trang 1. Mỗi tab của `SdViewTabs` là một view hệ thống có số đếm từ `counts`. Với `autoId` và `syncQueryParams`, tham số `view-order-status` giữ tab khi tải lại hoặc quay về từ trang con (E14).

Mở `/pattern/order?view-order-status=shipping` trong phiên mới sẽ hiện tab Đang giao. Công tắc Tab trạng thái phản ánh lựa chọn này trong lần xem hiện tại và giữ nguyên tùy chọn đã lưu cho các lần sau. Tắt công tắc hoặc chọn Mặc định sẽ xóa riêng tham số trạng thái, giữ các tham số khác và phần sau dấu `#`.

<!-- @source features/order/pages/list.page.tsx#state -->
```tsx
/** One state for the tabs, the score cards and the request. Another status reads again from the first page. */
const [status, setStatus] = useState<OrderStatus | null>(null);
const [counts, setCounts] = useState<OrderCounts | 'loading' | 'error'>('loading');
const chosen = useRef(status);
useEffect(() => {
  if (chosen.current === status) return;
  chosen.current = status;
  table.current?.reloadFirstPage();
}, [status]);
```

<!-- @source features/order/pages/list.page.tsx -->
```tsx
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

/** `SdViewTabs` keeps the open tab under this name in the address. */
const STATUS_PARAM = 'view-order-status';

/** One tab for each status, after "Tất cả". `meta.status` is what the list asks for. */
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
  /** Create and update are pages. The detail opens as the settings say, or as a page with `?view=page`. */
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
            click: (items) => notify.info(`Đã gửi ${items.length} phiếu giao tới máy in.`),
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
          // Only fields without a column. An `invisible` one waits in the setup of the table.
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
```

## Quy tắc

- MUST dùng `SdPageList`; bảng chính là `SdTable` trực tiếp trong thân (hoặc nằm trong `SdPageListMain`). Không viết `height` hay `overflow` cho danh sách (E1).
- MUST giữ `option` của `SdTable` ổn định bằng `useMemo`: option mới là một bảng mới, mất trang, sắp xếp và lựa chọn. Điều kiện ngoài bảng (tab, score card) đọc qua ref rồi gọi `reloadFirstPage()`.
- MUST mở chi tiết bằng link trên mã hoặc tên ở cột dữ liệu đầu tiên. Không có tác vụ Xem/Cập nhật trên dòng, trên thanh chọn nhiều hay ở header.
- MUST hiện mã dạng chữ khi thiếu quyền xem chi tiết; tính cờ quyền một lần ở đầu component bằng `useSdPermission().hasPermission(...)`, không gọi trong từng ô.
- MUST đặt trang chi tiết, tạo, cập nhật là route con của danh sách và truyền vào `child`; `detail="page"` ẩn danh sách, `detail="drawer"` giữ danh sách trên màn và trang con tự hiện trong drawer. Drawer xem/sửa nhanh ([drawer](drawer.md)) không phải route con: mở bằng state, không đổi URL.
- MUST bọc từng trang con tải động bằng `Suspense` riêng (`SdPatternRoutes` đã làm sẵn): danh sách phía sau giữ nguyên và focus quay về dòng vừa mở. Một `Suspense` chung ở ngoài sẽ thay cả danh sách bằng màn chờ.
- MUST tải lại danh sách khi trang con hay drawer đã lưu thành công (service đếm số lần thay đổi, `ReloadAfterChanges` đọc số đó), không tải lại mỗi lần đóng.
- MUST giữ một chỗ lọc cho mỗi field (E6): field có cột lọc dưới cột; `filter.search.filters` chỉ chứa field không có cột; có tab trạng thái thì tắt filter dưới cột Trạng thái. Từ khóa và các ô của `filter.search` nằm chung một hàng phía trên bảng.
- MUST truyền nguyên `PagingReq` (tham số thứ hai của `items`) vào service; service chuyển sang định dạng của API.
- SHOULD giữ mặc định `hideInlineFilter: false`; màn ít dữ liệu dùng `'auto'`; không dùng `true` (E7).
- SHOULD gọi `reloadFirstPage()` khi một điều kiện ngoài bảng đổi; `reload()` giữ trang hiện tại.
- MUST dựng tab trạng thái bằng `SdViewTabs` (view hệ thống, `meta` mang trạng thái) và bật `syncQueryParams` kèm `autoId` để trạng thái lên URL; không tự ghi query param (E14). `SdTabGroup` dành cho tab có panel nội dung riêng.

## Lỗi hay gặp

- Viết `option={{ ... }}` ngay trong JSX: mỗi lần vẽ lại là một option mới, bảng tải lại liên tục.
- Bọc `SdTable` trong `div` có chiều cao cố định hoặc `overflow: auto`: sinh scrollbar thứ hai, paginator bị đẩy khỏi màn hình.
- Lọc trạng thái ở cả tab, score card và dưới cột: ba state lệch nhau, request không khớp thứ người dùng thấy.
- Đổi tab mà vẫn ở trang 3: danh sách rỗng dù có dữ liệu.
- Lấy dữ liệu của dòng làm chi tiết: dòng chỉ có vài field; chi tiết luôn tải bằng `detail(id)`.
