import { useMemo, useState } from 'react';
import {
  createSdLayoutContextBrowserRuntime,
  SdBadge,
  SdButton,
  SdForbiddenPage,
  SdHomePage,
  SdHref,
  SdInput,
  SdLayout,
  SdLayoutProvider,
  SdNavigationProvider,
  SdNotFoundPage,
  SdPage,
  SdPageDetail,
  SdPageForm,
  SdPageList,
  SdPermissionGuard,
  SdPermissionProvider,
  SdSection,
  SdServicesProvider,
  SdTable,
  SdView,
  SdViewTabs,
  useSdLayout,
  useSdNotify,
  useSdPageFormLeave,
  useSdUnsavedChanges,
  type ISdLayoutConfiguration,
  type ISdSidebarConfiguration,
  type SdLayoutMenu,
  type SdNavigateOptions,
  type SdPageListDetail,
  type SdTableOption,
  type SdViewTab,
} from '@sdcorejs/react';

export type Version = '1' | '2' | '3' | '4';
export interface OfficeSettings {
  version: Version;
  detail: Exclude<SdPageListDetail, 'none'>;
  /** The user works in one of three stores. */
  stores: boolean;
  /** The overview has a table of contents. It takes 320px, so only the whole window has room for it. */
  toc: boolean;
}
export type Go = (url: string, options?: SdNavigateOptions) => void;

const menus: SdLayoutMenu[] = [
  { id: 'overview', title: 'Tổng quan', icon: 'layout-dashboard', path: '/overview', permission: true },
  {
    id: 'sale',
    title: 'Bán hàng',
    icon: 'shopping-cart',
    section: 'Vận hành',
    children: [
      {
        id: 'orders',
        title: 'Đơn hàng',
        icon: 'file-text',
        path: '/orders',
        permission: true,
        badge: { value: 4, color: 'warning' },
      },
      { id: 'quotes', title: 'Báo giá', path: '/quotes', permission: true },
      {
        id: 'after-sale',
        title: 'Sau bán hàng',
        children: [
          { id: 'returns', title: 'Đổi trả', path: '/returns', permission: true },
          { id: 'warranty', title: 'Bảo hành', path: '/warranty', permission: true },
        ],
      },
    ],
  },
  {
    id: 'stock',
    title: 'Kho hàng',
    icon: 'package',
    section: 'Vận hành',
    children: [
      { id: 'items', title: 'Hàng hóa', icon: 'tag', path: '/items', permission: true },
      { id: 'transfer', title: 'Chuyển kho', path: '/transfer', permission: true },
      { id: 'count', title: 'Kiểm kê', path: '/count', permission: 'STOCK_COUNT' },
    ],
  },
  {
    id: 'delivery',
    title: 'Giao hàng',
    icon: 'truck',
    section: 'Vận hành',
    path: '/delivery',
    permission: true,
    status: { label: '3 xe đang chạy', tone: 'success', live: true },
  },
  {
    id: 'reports',
    title: 'Báo cáo',
    icon: 'bar_chart',
    section: 'Quản lý',
    children: [
      { id: 'revenue', title: 'Doanh thu', path: '/revenue', permission: true },
      { id: 'debt', title: 'Công nợ', path: '/debt', permission: true },
      { id: 'forecast', title: 'Dự báo', path: '/forecast', permission: true, comingSoon: true },
    ],
  },
  { id: 'staff', title: 'Nhân viên', icon: 'users', section: 'Quản lý', path: '/staff', permission: true },
  {
    id: 'guide',
    title: 'Hướng dẫn',
    icon: 'file-text',
    placement: 'bottom',
    path: 'https://github.com/sdcorejs/sdcorejs-react',
    permission: true,
  },
];
const plain = new Map([
  ['/quotes', 'Báo giá'],
  ['/returns', 'Đổi trả'],
  ['/warranty', 'Bảo hành'],
  ['/items', 'Hàng hóa'],
  ['/transfer', 'Chuyển kho'],
  ['/count', 'Kiểm kê'],
  ['/delivery', 'Giao hàng'],
  ['/revenue', 'Doanh thu'],
  ['/debt', 'Công nợ'],
  ['/staff', 'Nhân viên'],
]);

const states = {
  new: { title: 'Mới', color: 'info' },
  packing: { title: 'Đang gói', color: 'warning' },
  sent: { title: 'Đã giao', color: 'success' },
} as const;
const names = [
  'Công ty CP Nội thất An Phát',
  'Nguyễn Thị Hồng Hạnh',
  'Khách sạn Sông Hàn',
  'Trần Quốc Bảo',
  'Trường THPT Lê Quý Đôn',
  'Lê Minh Châu',
  'Siêu thị Bình Minh',
];
const orders = Array.from({ length: 60 }, (_, index) => ({
  id: 'DH-' + (1060 - index),
  customer: names[index % names.length]!,
  phone: '09' + String(12_345_678 + index * 7_919),
  city: ['Hà Nội', 'Đà Nẵng', 'Huế', 'Cần Thơ'][index % 4]!,
  state: (index < 4 ? 'new' : index < 9 ? 'packing' : 'sent') as keyof typeof states,
  total: 780_000 + ((index * 37) % 23) * 1_450_000,
}));
type Order = (typeof orders)[number];
const money = (value: number) => value.toLocaleString('vi-VN') + ' đ';

function Overview({ toc }: { toc: boolean }) {
  return (
    <SdPage title="Tổng quan" description="Cửa hàng Long Biên, thứ Năm 24/12" width="wide" toc={toc}>
      <SdSection title="Hôm nay">
        <div className="section-body">
          <div className="demo-grid">
            <SdView label="Doanh thu" display="48.600.000 đ" />
            <SdView label="Đơn mới" display="4 đơn" />
            <SdView label="Khách vào cửa hàng" display="126 lượt" />
            <SdView label="Đơn chờ gói" display="5 đơn" />
          </div>
        </div>
      </SdSection>
      <SdSection title="Cần xử lý" subTitle="Đơn chưa giao quá hai ngày">
        <div className="section-body">
          <ul className="office-list">
            {orders.slice(4, 8).map(({ id, customer, total }) => (
              <li key={id}>
                <SdHref url={'/orders/' + id}>{id}</SdHref>
                <span>{customer}</span>
                <b>{money(total)}</b>
              </li>
            ))}
          </ul>
        </div>
      </SdSection>
      <SdSection title="Sắp hết hàng">
        <div className="section-body">
          <ul className="office-list">
            {['Bàn ăn gỗ sồi 1m6', 'Ghế Eames chân gỗ', 'Kệ sách 5 tầng', 'Tủ giày thông minh'].map(
              (name, at) => (
                <li key={name}>
                  <span>{name}</span>
                  <b>còn {at + 2}</b>
                </li>
              ),
            )}
          </ul>
        </div>
      </SdSection>
      <SdSection title="Ghi chú ca trước">
        <div className="section-body">
          <p>Xe 29C-118.42 về trễ, dời hai đơn sang chuyến chiều. Khách Sông Hàn hẹn nhận hàng lúc 15 giờ.</p>
          <p>Kho Gia Lâm nhập thêm 12 bàn ăn vào sáng mai, cần hai người nhận hàng từ 8 giờ.</p>
        </div>
      </SdSection>
      <SdSection title="Lịch giao">
        <div className="section-body">
          <div className="demo-grid">
            <SdView label="09:00" display="Hai Bà Trưng, 3 điểm" />
            <SdView label="11:00" display="Long Biên, 2 điểm" />
            <SdView label="14:00" display="Cầu Giấy, 4 điểm" />
            <SdView label="16:30" display="Gia Lâm, 1 điểm" />
          </div>
        </div>
      </SdSection>
    </SdPage>
  );
}

const views: SdViewTab<Order>[] = [
  { id: 'all', label: 'Tất cả', scope: 'system', query: { filters: [] } },
  { id: 'new', label: 'Mới', scope: 'system', query: { filters: [] } },
  { id: 'packing', label: 'Đang gói', scope: 'system', query: { filters: [] } },
  { id: 'sent', label: 'Đã giao', scope: 'system', query: { filters: [] } },
];
const counts = { new: 4, packing: 5 };
function Orders({ go, id, detail }: { go: Go; id: string | undefined; detail: OfficeSettings['detail'] }) {
  const [view, setView] = useState<string | null>('all');
  const option = useMemo<SdTableOption<Order>>(
    () => ({
      type: 'local',
      rowKey: 'id',
      items: () => orders.filter(({ state }) => view === 'all' || state === view),
      paginate: { pageSize: 20, pages: [20, 50] },
      columns: [
        {
          field: 'id',
          type: 'string',
          title: 'Mã đơn',
          width: '110px',
          cell: { templateRef: ({ item }) => <SdHref url={'/orders/' + item.id}>{item.id}</SdHref> },
        },
        { field: 'customer', type: 'string', title: 'Khách hàng', width: '240px' },
        { field: 'city', type: 'string', title: 'Giao đến', width: '120px' },
        {
          field: 'state',
          type: 'string',
          title: 'Trạng thái',
          width: '130px',
          cell: { templateRef: ({ item }) => <SdBadge {...states[item.state]} /> },
        },
        { field: 'total', type: 'number', title: 'Giá trị', width: '130px' },
      ],
      mobile: {
        template: {
          data: (order) => ({
            title: 'id',
            subtitle: 'customer',
            badge: states[order.state],
            highlight: 'total',
            fields: ['city'],
          }),
        },
      },
    }),
    [view],
  );
  const order = orders.find((item) => item.id === id);
  return (
    <SdPageList
      title="Đơn hàng"
      description="Đơn của cửa hàng trong 30 ngày qua"
      headerRight={
        <SdButton
          type="fill"
          color="primary"
          prefixIcon="add"
          title="Tạo đơn"
          onClick={() => go('/orders/new')}
        />
      }
      subheader={
        <SdViewTabs<Order>
          ariaLabel="Danh sách đơn hàng"
          views={views}
          counts={counts}
          selectedId={view}
          onSelectedIdChange={setView}
        />
      }
      detail={detail}
      child={id === undefined ? undefined : order ? <OrderPage order={order} /> : <SdNotFoundPage />}
    >
      <SdTable option={option} />
    </SdPageList>
  );
}

function OrderPage({ order }: { order: Order }) {
  const { success } = useSdNotify();
  return (
    <SdPageDetail
      key={order.id}
      title={'Đơn ' + order.id}
      description={order.customer}
      backLink="/orders"
      badges={[states[order.state]]}
      headerRight={
        <SdButton title="In phiếu" prefixIcon="print" onClick={() => success('Đã gửi tới máy in')} />
      }
      aside={
        <SdSection title="Giao hàng">
          <div className="section-body">
            <div className="office-stack">
              <SdView label="Giao đến" display={order.city} />
              <SdView label="Điện thoại" display={order.phone} hyperlink={'tel:' + order.phone} />
              <SdView label="Ghi chú" display={null} />
            </div>
          </div>
        </SdSection>
      }
      footerRight={
        <>
          <SdButton title="Hủy đơn" color="error" />
          <SdButton
            type="fill"
            color="primary"
            title="Xác nhận đã giao"
            disabled={order.state === 'sent'}
            onClick={() => success('Đã giao ' + order.id)}
          />
        </>
      }
    >
      <SdSection title="Hàng trong đơn">
        <div className="section-body">
          <ul className="office-list">
            {['Bàn ăn gỗ sồi 1m6', 'Ghế Eames chân gỗ, 4 chiếc', 'Phí giao và lắp đặt'].map((name, at) => (
              <li key={name}>
                <span>{name}</span>
                <b>{money(Math.round(order.total * [0.6, 0.35, 0.05][at]!))}</b>
              </li>
            ))}
          </ul>
        </div>
      </SdSection>
      <SdSection title="Thanh toán">
        <div className="section-body">
          <div className="demo-grid">
            <SdView label="Tổng tiền" display={money(order.total)} />
            <SdView label="Hình thức" display="Chuyển khoản" />
          </div>
        </div>
      </SdSection>
    </SdPageDetail>
  );
}

const blank = { customer: '', phone: '' };
function NewOrder({ go }: { go: Go }) {
  const { success } = useSdNotify();
  const [draft, edit] = useState(blank);
  const dirty = draft.customer !== '' || draft.phone !== '';
  useSdUnsavedChanges({ id: 'new-order', isDirty: dirty, discard: () => edit(blank) });
  return (
    <SdPageForm
      title="Tạo đơn hàng"
      backLink="/orders"
      footerRight={
        <>
          <SdButton title="Quay lại" onClick={() => go('/orders')} />
          <SdButton
            type="fill"
            color="primary"
            title="Lưu đơn"
            disabled={!dirty}
            onClick={() => {
              edit(blank);
              success('Đã lưu đơn hàng');
            }}
          />
        </>
      }
    >
      <SdSection title="Khách hàng">
        <div className="section-body">
          <div className="demo-grid">
            <SdInput
              label="Tên khách hàng"
              model={draft.customer}
              onModelChange={(customer) => edit({ ...draft, customer: customer ?? '' })}
            />
            <SdInput
              label="Điện thoại"
              model={draft.phone}
              onModelChange={(phone) => edit({ ...draft, phone: phone ?? '' })}
            />
          </div>
        </div>
      </SdSection>
    </SdPageForm>
  );
}

function Plain({ title }: { title: string }) {
  const { service } = useSdLayout();
  const store = service.context.getCurrentContext();
  return (
    <SdPage title={title} description={store?.title} width="wide">
      <SdSection title={title}>
        <div className="section-body">
          <p>Trang này chỉ để thử thanh menu.</p>
        </div>
      </SdSection>
    </SdPage>
  );
}

function Page({ url, go, settings: { detail, toc } }: { url: string; go: Go; settings: OfficeSettings }) {
  const path = url.split(/[?#]/, 1)[0]!;
  if (path === '/') return <SdHomePage />;
  if (path === '/overview') return <Overview toc={toc} />;
  if (path === '/orders/new') return <NewOrder go={go} />;
  if (path === '/orders') return <Orders go={go} id={undefined} detail={detail} />;
  if (path.startsWith('/orders/')) return <Orders go={go} id={path.slice(8)} detail={detail} />;
  if (path === '/debt') return <SdForbiddenPage />;
  const title = plain.get(path);
  return title ? <Plain title={title} /> : <SdNotFoundPage />;
}

function sidebar({ version, stores }: OfficeSettings): ISdSidebarConfiguration {
  const base = {
    defaultTitle: 'Nhà Mộc',
    context: {
      label: 'Cửa hàng',
      items: stores
        ? [
            { id: 'lb', title: 'Long Biên', subtitle: '12 Nguyễn Văn Cừ' },
            { id: 'cg', title: 'Cầu Giấy', subtitle: '86 Trần Thái Tông' },
            { id: 'dn', title: 'Đà Nẵng', subtitle: '40 Bạch Đằng' },
          ]
        : [],
    },
  };
  if (version === '1') return { ...base, version: 1, pin: { enabled: true } };
  if (version === '2') return { ...base, version: 2, primaryMenuIds: ['overview', 'sale', 'stock'] };
  if (version === '3') return { ...base, version: 3 };
  return { ...base, version: 4, mobile: { bottomBar: ['overview', 'orders', 'items', 'delivery'] } };
}

function Shell({
  url,
  go,
  createHref,
  settings,
  restart,
}: {
  url: string;
  go: Go;
  createHref?: (url: string) => string;
  settings: OfficeSettings;
  restart: () => void;
}) {
  const { info } = useSdNotify();
  const leave = useSdPageFormLeave();
  const [configuration] = useState<ISdLayoutConfiguration>(() => ({
    homeUrl: '/overview',
    sidebar: sidebar(settings),
    userInfo: {
      fullName: 'Nguyễn Thu Hà',
      email: 'ha.nguyen@example.com',
      role: { text: 'Quản lý cửa hàng', icon: 'store' },
    },
    storageNamespace: 'showcase',
    signout: () => info('Đăng xuất'),
    changePassword: () => info('Đổi mật khẩu'),
    setting: () => info('Cài đặt'),
    notification: { count: 3, action: () => info('Thông báo') },
    // A real application leaves this out: the browser then loads the page again.
    contextRuntime: { ...createSdLayoutContextBrowserRuntime(window), reload: restart },
  }));
  // A router asks here before it leaves a page, for example with `useBlocker` of React Router.
  const visit: Go = (next, options) => {
    void leave().then((agreed) => agreed && go(next, options));
  };
  return (
    <SdNavigationProvider url={url} onNavigate={visit} createHref={createHref}>
      <SdLayoutProvider configuration={configuration}>
        <SdLayout menus={menus}>
          <Page url={url} go={visit} settings={settings} />
        </SdLayout>
      </SdLayoutProvider>
    </SdNavigationProvider>
  );
}

const permissions = { loadPermissions: () => ['STOCK_COUNT'] };
/** A small back office with a router of its own, so the layout runs inside the documentation and in a whole window. */
export function Office(props: {
  url: string;
  go: Go;
  createHref?: (url: string) => string;
  settings: OfficeSettings;
}) {
  const [run, restart] = useState(0);
  const { version, stores } = props.settings;
  return (
    <SdServicesProvider>
      <SdPermissionProvider configuration={permissions}>
        {/* Loads the permissions. Without them the menu leaves out every entry that needs one. */}
        <SdPermissionGuard>
          <Shell key={[version, stores, run].join()} {...props} restart={() => restart(run + 1)} />
        </SdPermissionGuard>
      </SdPermissionProvider>
    </SdServicesProvider>
  );
}
