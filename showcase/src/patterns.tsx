import { useEffect, useState } from 'react';
import { SdCoreProvider, SdNavigationProvider } from '@sdcorejs/react';
import {
  SdPatternProvider,
  SdPatternRoutes,
  type SdPatternConfiguration,
} from '@sdcorejs/react/modules/pattern';
import { SdServicesProvider } from '@sdcorejs/react/services';
import { sourceOf } from './library';
import { Choice, Playground, Reference } from './ui';

const base = '/pattern';
/** Vietnamese screens: fields and details write numbers as the tables do in Vietnamese. */
const format = { number: '1.234.567,89' } as const;
const screens = {
  'Mục lục': base,
  'Đơn hàng': base + '/order',
  'Sản phẩm': base + '/product',
  'Khách hàng': base + '/customer',
  'Hồ sơ 360°': base + '/customer/12/360',
  'Duyệt đề nghị': base + '/approval',
  'Nhập dữ liệu': base + '/import',
} as const;
type Screen = keyof typeof screens;
const names = Object.keys(screens) as Screen[];

function PatternDemo() {
  const [url, go] = useState<string>(screens['Đơn hàng']);
  const path = url.split(/[?#]/, 1)[0]!;
  const screen = [...names].reverse().find((name) => path.startsWith(screens[name])) ?? 'Mục lục';
  return (
    <Playground
      wide
      code={`<SdServicesProvider>
  <SdNavigationProvider url={url} onNavigate={navigate}>
    <SdPatternProvider>
      <SdPatternRoutes basePath="/pattern" />
    </SdPatternProvider>
  </SdNavigationProvider>
</SdServicesProvider>`}
      feedback={'Địa chỉ: ' + url}
      onReset={() => go(screens['Đơn hàng'])}
      controls={
        <>
          <Choice label="Màn" values={names} value={screen} set={(next) => go(screens[next])} />
          <a href={'#samples' + url} target="_blank" rel="noopener">
            Mở cả cửa sổ
          </a>
        </>
      }
    >
      <div className="office-frame workshop-frame">
        <SdCoreProvider configuration={{ format }}>
          <Patterns url={url} go={go} />
        </SdCoreProvider>
      </div>
    </Playground>
  );
}

function Patterns({
  url,
  go,
  createHref,
  configuration,
}: {
  url: string;
  go: (url: string, options: { replace?: boolean }) => void;
  createHref?: (url: string) => string;
  configuration?: SdPatternConfiguration;
}) {
  return (
    <SdServicesProvider>
      <SdNavigationProvider url={url} onNavigate={go} createHref={createHref}>
        <SdPatternProvider configuration={configuration}>
          <SdPatternRoutes basePath={base} />
        </SdPatternProvider>
      </SdNavigationProvider>
    </SdServicesProvider>
  );
}

export function PatternPage() {
  return (
    <>
      <PatternDemo />
      <Reference name="SdPatternRoutes" path="modules/pattern" parts={['SdPatternProvider']}>
        <p>
          Mỗi màn là code React hoàn chỉnh chạy trên dữ liệu mẫu cố định, có cả lỗi giả lập và ba vai trò để
          thử. Nút <strong>Xem source</strong> ở thanh dưới cùng hiện tài liệu và code của màn đang mở.
        </p>
        <p>
          Khi chép sang dự án, lấy thêm phần dùng chung mà các màn gọi tới: điều hướng, dữ liệu mẫu, hàm định
          dạng và CSS. Cả thư mục nằm ở <a href={sourceOf('modules/pattern/src')}>modules/pattern/src</a> trên
          GitHub.
        </p>
        <p>
          Đây là màn để đọc và chép, ứng dụng không cần cài. Mock API và vai trò mẫu chỉ có bên trong{' '}
          <code>SdPatternProvider</code>, không đụng tới API và quyền của ứng dụng.
        </p>
      </Reference>
    </>
  );
}

const read = () => /^#samples(\/pattern(?:[/?#].*)?)$/.exec(window.location.hash)?.[1] ?? base;
const createHref = (url: string) => '#samples' + url;
/** The screens in the whole window. What follows `#samples` is the address of the application. */
export default function PatternWindow() {
  const [url, set] = useState(read);
  useEffect(() => {
    const follow = () => set(read());
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);
  const theme = new URLSearchParams(window.location.search).get('theme') === 'dark' ? 'dark' : 'light';
  return (
    <SdCoreProvider configuration={{ language: 'vi', theme, format }}>
      <main className="workshop-window">
        <Patterns
          url={url}
          createHref={createHref}
          go={(next, { replace }) => {
            if (replace) {
              window.history.replaceState(window.history.state, '', createHref(next));
              set(read());
            } else window.location.hash = createHref(next);
          }}
        />
      </main>
    </SdCoreProvider>
  );
}
