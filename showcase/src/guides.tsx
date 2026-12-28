import { useState } from 'react';
import { SdCoreProvider, SdButton, useSdDateTime, useSdI18n, useSdTheme } from '@sdcorejs/react';
import meta from 'virtual:sd-api';
import { repo } from './library';
import { ExtrasTable } from './setup';
import { Snippet } from './snippet';

/** The library names the font and leaves loading it to the application. */
function Font() {
  return (
    <>
      <h2>Phông chữ</h2>
      <p>
        Giao diện dùng IBM Plex Sans, nhưng gói không kèm phông. Ứng dụng tự tải phông, nếu không trình duyệt
        dùng phông của hệ thống.
      </p>
      <Snippet
        code={`// Sau khi chạy: npm install @fontsource/ibm-plex-sans
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-sans/700.css';`}
      />
    </>
  );
}

export function Start() {
  return (
    <>
      <h2>Cài đặt</h2>
      <p>
        Trang này minh họa <code>@sdcorejs/react@{meta.version}</code>. Trong ứng dụng React 19, cài gói từ
        npm cùng Ant Design 6.
      </p>
      <Snippet code={`npm install @sdcorejs/react@${meta.version} antd@^6.7.4`} />
      <h2>Ví dụ đầu tiên</h2>
      <Snippet
        code={`import { SdButton, SdCoreProvider, SdServicesProvider, useSdNotify } from '@sdcorejs/react';
import '@sdcorejs/react/assets/css/sd-core.css';

function Save() {
  const notify = useSdNotify();
  return (
    <SdButton title="Lưu" color="primary" type="fill"
      onClick={() => notify.success('Đã lưu')} />
  );
}

export function App() {
  return (
    <SdCoreProvider configuration={{ language: 'vi' }}>
      <SdServicesProvider>
        <Save />
      </SdServicesProvider>
    </SdCoreProvider>
  );
}`}
      />
      <p>
        Đặt hai provider một lần ở gốc ứng dụng. <code>SdCoreProvider</code> cấp ngôn ngữ và giao diện.{' '}
        <code>SdServicesProvider</code> cấp thông báo, câu hỏi xác nhận, lưu trữ và kích thước màn hình. Thiếu
        nó, các component như <a href="#layout">SdLayout</a> hoặc <a href="#form-builder">SdFormBuilder</a>{' '}
        báo lỗi <code>Service hooks require SdServicesProvider</code>.
      </p>
      <p>
        <a href="#button">Thử SdButton</a> hoặc xem cách <a href="#forms">quản lý dữ liệu biểu mẫu</a>.
      </p>
      <Font />
      <h2>Gói cài thêm</h2>
      <p>
        Vài component dùng thêm gói khác. Chỉ cài gói của component mà ứng dụng dùng. Trình duyệt tải gói khi
        cần tới.
      </p>
      <ExtrasTable />
    </>
  );
}
function LocalTime() {
  const dates = useSdDateTime();
  return (
    <output aria-label="Giờ tại địa phương">
      {dates.toFormat('1960-05-19T16:00:00Z', 'dd/MM/yyyy HH:mm')}
    </output>
  );
}
export function Configuration() {
  const [zone, setZone] = useState('Asia/Ho_Chi_Minh');
  return (
    <>
      <p>
        Mỗi provider quản lý một vùng giao diện. Để cập nhật ứng dụng, truyền đối tượng cấu hình mới vào
        provider. Dùng hook <code>useSdConfiguration()</code> trong component con để đọc cấu hình.
      </p>
      <Snippet
        code={`import { SdCoreProvider, type ISdCoreConfiguration } from '@sdcorejs/react';

const configuration = {
  language: 'vi',
  timeZone: 'local',
  theme: 'light',
  format: { number: '1,234,567.89' },
} satisfies ISdCoreConfiguration;

<SdCoreProvider configuration={configuration}>
  <App />
</SdCoreProvider>`}
      />
      <h2>Cùng một thời điểm ở ba múi giờ</h2>
      <p>
        Vào tháng 5 năm 1960, giờ địa phương ở TP.HCM đi trước Bangkok một giờ. Thử đổi múi giờ cho mốc 16 giờ
        UTC ngày 19/05/1960.
      </p>
      <div className="filters">
        <label>
          Múi giờ{' '}
          <select value={zone} onChange={(e) => setZone(e.target.value)}>
            {['Asia/Ho_Chi_Minh', 'Asia/Bangkok', 'UTC'].map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </label>
        <SdCoreProvider configuration={{ timeZone: zone }}>
          <LocalTime />
        </SdCoreProvider>
      </div>
      <Snippet
        code={`import { SdCoreProvider, useSdDateTime } from '@sdcorejs/react';

function LocalTime() {
  const dates = useSdDateTime();
  return <time>{dates.toFormat('1960-05-19T16:00:00Z', 'dd/MM/yyyy HH:mm')}</time>;
}

export function Example() {
  return <SdCoreProvider configuration={{ timeZone: '${zone}' }}>
    <LocalTime />
  </SdCoreProvider>;
}`}
      />
      <h2>Chuyển từ Angular</h2>
      <p>
        Thay <code>provideSdCore()</code> bằng <code>SdCoreProvider</code>. Tên và kiểu của các khóa cấu hình
        giữ như bên Angular. Số và ngày trong mọi component theo cấu hình này.
      </p>
    </>
  );
}
// Native color inputs return six sRGB hex digits. Pick the higher WCAG contrast ratio.
function foreground(hex: string) {
  function linear(offset: number) {
    const c = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }
  const luminance = 0.2126 * linear(1) + 0.7152 * linear(3) + 0.0722 * linear(5);
  const black = (luminance + 0.05) / 0.05;
  const white = 1.05 / (luminance + 0.05);
  return black >= white ? '#000000' : '#ffffff';
}
export function Theme() {
  const { tokens, mode } = useSdTheme();
  const [color, set] = useState('#7350cf');
  const primaryContrast = foreground(color);
  return (
    <>
      <div className="example">
        <label className="picker">
          Màu chính <input type="color" value={color} onChange={(e) => set(e.target.value)} />
        </label>
        <SdCoreProvider configuration={{ theme: mode, tokens: { primary: color, primaryContrast } }}>
          <SdButton color="primary" type="fill" title="Bản xem trước" onClick={() => set('#1357b8')} />
        </SdCoreProvider>
      </div>
      <Snippet
        code={`<SdCoreProvider configuration={{ theme: '${mode}', tokens: { primary: '${color}', primaryContrast: '${primaryContrast}' } }}>
  <App />
</SdCoreProvider>`}
      />
      <h2>Bảng màu hiện tại</h2>
      <div className="palette">
        {Object.entries(tokens)
          .filter(([, v]) => typeof v === 'string' && /^#/.test(v))
          .map(([key, value]) => (
            <div key={key}>
              <i style={{ backgroundColor: String(value) }} />
              <strong>{key}</strong>
              <code>{String(value)}</code>
            </div>
          ))}
      </div>
      <Font />
    </>
  );
}
export function Locales() {
  const { language, t } = useSdI18n();
  return (
    <>
      <p>
        Thay đổi ngôn ngữ ở đầu trang để thử thông báo của thư viện và locale của Ant Design. Nội dung hướng
        dẫn được viết bằng tiếng Việt.
      </p>
      <div className="example" lang={language}>
        {t('core.form.input.minlength', { min: 3 })}
      </div>
      <Snippet
        code={`const { t } = useSdI18n();
t('core.form.input.minlength', { min: 3 });

<SdCoreProvider configuration={{
  language: '${language}',
  translations: { vi: { 'core.form.input.required': 'Hãy nhập họ tên' } }
}}>
  <App />
</SdCoreProvider>`}
      />
    </>
  );
}
export function Migration() {
  return (
    <>
      <h2>Từ template sang JSX</h2>
      <Snippet
        code={`<sd-input [(model)]="name" [maxlength]="50"
  (sdChange)="track($event)" />`}
      />
      <Snippet
        code={`const [name, setName] = useState<string | null>(null);

<SdInput model={name} onModelChange={setName}
  maxlength={50} onSdChange={track} />`}
      />
      <p>
        Giữ <code>onModelChange</code> để cập nhật state và <code>onSdChange</code> cho tác vụ phụ. Dùng ref
        để gọi phương thức công khai. Thay nội dung chiếu bằng children hoặc hàm render có kiểu rõ ràng.
      </p>
      <h2>Trước khi chuyển một màn hình</h2>
      <p>
        Tra <a href="#parity">trạng thái từng API</a> để biết tên tương ứng trong React. Đọc thêm{' '}
        <a href={repo + '/blob/main/docs/parity/known-differences.md'}>các khác biệt đã biết</a> (tiếng Anh).
      </p>
    </>
  );
}
const statuses: Readonly<Record<string, string>> = {
  Verified: 'Đã đối chiếu',
  'Angular-only': 'Chỉ có ở Angular',
  Partial: 'Đã chuyển, chờ duyệt lần cuối',
};
export function Parity() {
  const [q, search] = useState(''),
    [filter, select] = useState('All');
  // Names with this letter are private in Angular as well.
  const all = meta.parity.filter((item) => !item.name.startsWith('ɵ'));
  const entries = all.filter(
    (item) =>
      (filter === 'All' || item.implementationStatus === filter) &&
      [item.name, item.angularPath].join(' ').toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <>
      <p>
        Mốc khảo sát Angular{' '}
        <a href={`https://github.com/sdcorejs/sdcorejs-angular/tree/${meta.inventorySha}`}>
          {meta.inventorySha.slice(0, 10)}
        </a>
        . Dòng “Đã đối chiếu” đã được so hành vi với bản Angular. Dòng “Chỉ có ở Angular” gắn với cách làm
        riêng của Angular, như module và token của DI, nên React không cần.
      </p>
      <div className="filters">
        <input
          aria-label="Tìm API"
          placeholder="Tìm tên hoặc đường dẫn"
          type="search"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <select aria-label="Trạng thái" value={filter} onChange={(e) => select(e.target.value)}>
          <option value="All">Tất cả</option>
          {[...new Set(all.map((p) => p.implementationStatus))].map((s) => (
            <option key={s} value={s}>
              {statuses[s] ?? s}
            </option>
          ))}
        </select>
      </div>
      <p role="status">
        {entries.length} / {all.length} API
      </p>
      <table>
        <thead>
          <tr>
            <th>Tên export</th>
            <th>Trạng thái</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.name + e.angularPath}>
              <td>
                <a
                  href={`https://github.com/sdcorejs/sdcorejs-angular/blob/${meta.inventorySha}/versions/v19/projects/sdcorejs-angular/${e.angularPath}`}
                >
                  {e.name}
                </a>
              </td>
              <td>{statuses[e.implementationStatus] ?? e.implementationStatus}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
