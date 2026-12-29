import { useEffect, useState } from 'react';
import { SdCoreProvider } from '@sdcorejs/react';
import { Office, type OfficeSettings, type Version } from './office';
import { Choice, Playground, Reference, Toggle } from './ui';

const start: OfficeSettings = { version: '4', detail: 'page', stores: true, toc: false };
const versions = ['1', '2', '3', '4'] as const;
const details = { 'Thay danh sách': 'page', 'Ngăn kéo': 'drawer' } as const;
type Detail = keyof typeof details;

function LayoutDemo() {
  const [settings, set] = useState(start);
  const [url, go] = useState('/overview');
  const { version, stores } = settings;
  return (
    <Playground
      wide
      code={`<SdNavigationProvider url={url} onNavigate={navigate}>
  <SdLayoutProvider
    configuration={{
      homeUrl: '/overview',
      sidebar: { version: ${version}, defaultTitle: 'Nhà Mộc'${stores ? ", context: { label: 'Cửa hàng', items: stores }" : ''} },
      userInfo: () => api.me(),
      signout: () => auth.signout(),
    }}
  >
    <SdLayout menus={menus}>
      <Outlet />
    </SdLayout>
  </SdLayoutProvider>
</SdNavigationProvider>`}
      feedback={'Địa chỉ: ' + url}
      onReset={() => {
        set(start);
        go('/overview');
      }}
      controls={
        <>
          <Choice
            label="Phiên bản"
            values={versions}
            value={version}
            set={(next) => set({ ...settings, version: next })}
          />
          <Choice
            label="Mở chi tiết đơn"
            values={Object.keys(details) as Detail[]}
            value={settings.detail === 'page' ? 'Thay danh sách' : 'Ngăn kéo'}
            set={(next) => set({ ...settings, detail: details[next] })}
          />
          <Toggle label="Nhiều cửa hàng" value={stores} set={(next) => set({ ...settings, stores: next })} />
          <a href={`#office/${version}${url}`} target="_blank" rel="noopener">
            Mở cả cửa sổ
          </a>
        </>
      }
    >
      <div className="office-frame">
        <Office url={url} go={(next) => go(next)} settings={settings} />
      </div>
    </Playground>
  );
}

export function LayoutPage() {
  return (
    <>
      <LayoutDemo />
      <Reference name="SdLayout" path="modules/layout" parts={['SdLayoutProvider']}>
        <p>
          Menu chỉ hiện trang mà người dùng có quyền xem. Mục Công nợ mở trang không có quyền, còn địa chỉ lạ
          mở trang không tìm thấy.
        </p>
        <p>
          Cửa sổ hẹp hơn 1024px chuyển sang dạng điện thoại. Phiên bản 4 mở ô tìm menu bằng Ctrl + K, hoặc ⌘ K
          trên máy Mac.
        </p>
        <p>Mục lục của trang Tổng quan cần thêm chỗ, nên chỉ hiện khi mở cả cửa sổ.</p>
      </Reference>
    </>
  );
}

const read = () => {
  const [, version, path] = /^#office\/([1-4])(\/.*)?$/.exec(window.location.hash) ?? [];
  return { version: (version ?? '4') as Version, url: path ?? '/overview' };
};
/** The sample in the whole window. The address after `#office/<version>` is the address of the application. */
export default function OfficeWindow() {
  const [{ version, url }, set] = useState(read);
  useEffect(() => {
    const follow = () => set(read());
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);
  const createHref = (next: string) => `#office/${version}${next}`;
  const dark = new URLSearchParams(window.location.search).get('theme') === 'dark';
  return (
    <SdCoreProvider
      configuration={{ language: 'vi', theme: dark ? 'dark' : 'light', format: { number: '1.234.567,89' } }}
    >
      <Office
        url={url}
        createHref={createHref}
        go={(next, options) => {
          if (options?.replace) {
            window.history.replaceState(null, '', createHref(next));
            set(read());
          } else window.location.hash = createHref(next);
        }}
        settings={{ ...start, version, toc: true }}
      />
    </SdCoreProvider>
  );
}
