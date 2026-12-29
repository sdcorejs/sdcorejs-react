import { useEffect, useState } from 'react';
import { SdCoreProvider } from '@sdcorejs/react';
import type { SdGenericDisplay } from '@sdcorejs/react/modules/generic';
import { Choice, Playground, Reference, Toggle } from './ui';
import { Workshop, type WorkshopSettings } from './workshop';

const orders = '/generic/shop/order';
const start: WorkshopSettings = { display: 'page', role: 'all' };
const displays = { 'Thay danh sách': 'page', 'Ngăn kéo': 'side-drawer' } as const;
const entities = { 'Đơn hàng': orders, 'Khách hàng': '/generic/shop/customer' } as const;

function ScreensDemo() {
  const [settings, set] = useState(start);
  const [url, go] = useState<string>(orders);
  const [event, report] = useState('');
  return (
    <Playground
      wide
      code={`const shop: SdGenericAdapter = {
  module: 'shop',
  schema: (entity) => api.get('/shop/' + entity + '/schema'),
  // query, detail, create, update, delete${settings.display === 'page' ? '' : "\n  display: () => 'side-drawer',"}
};
const generic = { adapters: [shop] };

<SdNavigationProvider url={url} onNavigate={navigate}>
  <SdGenericProvider configuration={generic}>
    <SdGenericRoutes />
  </SdGenericProvider>
</SdNavigationProvider>`}
      feedback={'Địa chỉ: ' + url + (event && ' · ' + event)}
      onReset={() => {
        set(start);
        go(orders);
        report('');
      }}
      controls={
        <>
          <Choice
            label="Dữ liệu"
            values={Object.keys(entities) as (keyof typeof entities)[]}
            value={url.startsWith(entities['Khách hàng']) ? 'Khách hàng' : 'Đơn hàng'}
            set={(next) => go(entities[next])}
          />
          <Choice
            label="Mở biểu mẫu"
            values={Object.keys(displays) as (keyof typeof displays)[]}
            value={settings.display === 'page' ? 'Thay danh sách' : 'Ngăn kéo'}
            set={(next) => set({ ...settings, display: displays[next] })}
          />
          <Toggle
            label="Chỉ được xem"
            value={settings.role === 'view'}
            set={(view) => set({ ...settings, role: view ? 'view' : 'all' })}
          />
          <a href={`#workshop/${settings.display}${url}`} target="_blank" rel="noopener">
            Mở cả cửa sổ
          </a>
        </>
      }
    >
      <div className="office-frame workshop-frame">
        <Workshop url={url} go={go} settings={settings} report={report} />
      </div>
    </Playground>
  );
}

export function ScreensPage() {
  return (
    <>
      <ScreensDemo />
      <Reference name="SdGenericRoutes" path="modules/generic" parts={['SdGenericProvider']}>
        <p>
          Ứng dụng chỉ viết phần gọi backend, gọi là adapter. Danh sách, biểu mẫu, nhập Excel và màn cấu hình
          đều dựng từ schema mà backend trả về.
        </p>
        <p>
          Quyền của người dùng quyết định nút nào hiện. Người chỉ được xem mở địa chỉ tạo đơn thì thấy màn báo
          không có quyền. Backend vẫn phải tự kiểm tra từng yêu cầu.
        </p>
      </Reference>
    </>
  );
}

const read = () => {
  const [, display, path] = /^#workshop\/(page|side-drawer)(\/.*)?$/.exec(window.location.hash) ?? [];
  return { display: (display ?? 'page') as SdGenericDisplay, url: path ?? orders };
};
/** The sample in the whole window. The address after `#workshop/<display>` is the address of the application. */
export default function WorkshopWindow() {
  const [{ display, url }, set] = useState(read);
  useEffect(() => {
    const follow = () => set(read());
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);
  const createHref = (next: string) => `#workshop/${display}${next}`;
  const query = new URLSearchParams(window.location.search);
  return (
    <SdCoreProvider
      configuration={{
        language: 'vi',
        theme: query.get('theme') === 'dark' ? 'dark' : 'light',
        format: { number: '1.234.567,89' },
      }}
    >
      <main className="workshop-window">
        <Workshop
          url={url}
          createHref={createHref}
          go={(next, { replace }) => {
            if (replace) {
              window.history.replaceState(null, '', createHref(next));
              set(read());
            } else window.location.hash = createHref(next);
          }}
          settings={{ display, role: query.get('role') === 'view' ? 'view' : 'all' }}
        />
      </main>
    </SdCoreProvider>
  );
}
