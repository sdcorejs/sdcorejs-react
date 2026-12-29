import { useState, type ReactNode } from 'react';
import {
  SdButton,
  SdInput,
  SdServicesProvider,
  SdTabRouterOutlet,
  SdTabRouterService,
  useSdNotify,
  useSdTab,
  useSdUnsavedChanges,
  type SdTabNavigateOptions,
} from '@sdcorejs/react';
import { Playground, Reference, Toggle } from './ui';

const orders = [
  { id: 'DH-1042', customer: 'Công ty CP Nội thất An Phát', total: '48.600.000 đ' },
  { id: 'DH-1043', customer: 'Nguyễn Thị Hồng Hạnh', total: '1.250.000 đ' },
  { id: 'DH-1044', customer: 'Siêu thị Bình Minh', total: '12.940.000 đ' },
  { id: 'DH-1045', customer: 'Trần Quốc Bảo', total: '780.000 đ' },
  { id: 'DH-1046', customer: 'Khách sạn Sông Hàn', total: '96.300.000 đ' },
  { id: 'DH-1047', customer: 'Lê Minh Châu', total: '2.115.000 đ' },
  { id: 'DH-1048', customer: 'Trường THPT Lê Quý Đôn', total: '31.700.000 đ' },
  { id: 'DH-1049', customer: 'Phạm Gia Huy', total: '560.000 đ' },
];
/** Made once, so the buttons around the outlet can close tabs. */
const tabs = new SdTabRouterService();

type Go = (url: string, options?: SdTabNavigateOptions) => void;

function OrdersPage({ go, replace }: { go: Go; replace: boolean }) {
  const [search, setSearch] = useState('');
  useSdTab({ name: 'Đơn hàng', icon: 'list' });
  const shown = orders.filter(({ id, customer }) =>
    (id + customer).toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <div className="tabs-page">
      <SdInput
        label="Tìm đơn hàng"
        model={search}
        onModelChange={(value) => setSearch(String(value ?? ''))}
      />
      <ul className="tabs-orders">
        {shown.map(({ id, customer, total }) => (
          <li key={id}>
            <SdButton
              type="text"
              title={id}
              onClick={() => go('/orders/' + id, { state: { replaceTab: replace } })}
            />
            <span>{customer}</span>
            <b>{total}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

function OrderPage({ id }: { id: string }) {
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState('');
  const { success } = useSdNotify();
  const dirty = note !== saved;
  const tab = useSdTab({ name: 'Đơn ' + id, icon: 'file-text', color: 'info', dirty });
  useSdUnsavedChanges({
    id: 'order',
    isDirty: dirty,
    message: `Ghi chú của đơn ${id} chưa được lưu.`,
    save: () => {
      setSaved(note);
      success('Đã lưu ' + id);
      return true;
    },
    discard: () => setNote(saved),
  });
  const order = orders.find((item) => item.id === id);
  return (
    <div className="tabs-page">
      <dl>
        <dt>Khách hàng</dt>
        <dd>{order?.customer}</dd>
        <dt>Giá trị</dt>
        <dd>{order?.total}</dd>
      </dl>
      <SdInput
        label="Ghi chú giao hàng"
        model={note}
        onModelChange={(value) => setNote(String(value ?? ''))}
      />
      <div className="tabs-actions">
        <SdButton
          type="fill"
          color="primary"
          title="Lưu"
          disabled={!dirty}
          onClick={() => {
            setSaved(note);
            success('Đã lưu ' + id);
          }}
        />
        {tab && <SdButton title="Đóng đơn này" onClick={() => void tab.close()} />}
      </div>
    </div>
  );
}

function StartPage({ go }: { go: Go }) {
  useSdTab({ name: 'Trang chủ', icon: 'house' });
  return (
    <div className="tabs-page">
      <p>Mỗi trang bạn mở sẽ nằm trong một tab.</p>
      <SdButton type="fill" color="primary" title="Xem đơn hàng" onClick={() => go('/orders')} />
    </div>
  );
}

function TabRouterDemo() {
  // The router of an application gives these. The address of this site stays as it is.
  const [location, setLocation] = useState({ url: '/orders', key: 0, state: undefined as unknown });
  const [replace, setReplace] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [title, setTitle] = useState(false);
  const [go] = useState(
    () =>
      (url: string, { state }: SdTabNavigateOptions = {}) =>
        setLocation(({ key }) => ({ url, key: key + 1, state })),
  );
  const [, first, id] = location.url.split('/');
  let page: ReactNode = <StartPage go={go} />;
  if (first === 'orders') page = id ? <OrderPage id={id} /> : <OrdersPage go={go} replace={replace} />;
  return (
    <Playground
      wide
      code={`// Router của ứng dụng cấp url, key, state và navigate
<SdTabRouterOutlet
  url={url}
  navigationKey={key}
  state={state}
  onNavigate={navigate}${title ? '\n  syncBrowserTitle' : ''}${disabled ? '\n  disabled' : ''}
>
  {page}
</SdTabRouterOutlet>

function OrderPage({ id }: { id: string }) {
  useSdTab({ name: 'Đơn ' + id, icon: 'file-text', color: 'info', dirty });
  …
}`}
      onReset={() => {
        void tabs.closeOthers();
        setReplace(false);
        setDisabled(false);
        setTitle(false);
      }}
      feedback={'Địa chỉ: ' + location.url}
      controls={
        <>
          <div className="demo-row">
            <SdButton title="Danh sách đơn" onClick={() => go('/orders')} />
            <SdButton
              title="Tải lại trang đang mở"
              onClick={() => go(location.url, { state: { forceReload: true } })}
            />
            <SdButton title="Đóng các tab khác" onClick={() => void tabs.closeOthers()} />
          </div>
          <Toggle label="Mở đơn ngay trên tab hiện tại" value={replace} set={setReplace} />
          <Toggle label="Tên tab trên tiêu đề trình duyệt" value={title} set={setTitle} />
          <Toggle label="Tắt tab" value={disabled} set={setDisabled} />
        </>
      }
    >
      <SdTabRouterOutlet
        className="tabs-demo"
        url={location.url}
        navigationKey={String(location.key)}
        state={location.state}
        onNavigate={go}
        service={tabs}
        syncBrowserTitle={title}
        disabled={disabled}
      >
        {page}
      </SdTabRouterOutlet>
    </Playground>
  );
}

export function TabRouterPage() {
  return (
    <>
      <SdServicesProvider>
        <TabRouterDemo />
      </SdServicesProvider>
      <Reference name="SdTabRouterOutlet" path="components/tab-router">
        <p>
          Mở vài đơn hàng, ghi chú vào một đơn rồi chuyển tab: nội dung vẫn còn. Đóng tab có ghi chú chưa lưu
          thì ứng dụng hỏi lại.
        </p>
        <p>Chuột giữa hoặc phím Delete đóng tab. Chuột phải mở thêm lựa chọn. Kéo tab để đổi chỗ.</p>
      </Reference>
    </>
  );
}
