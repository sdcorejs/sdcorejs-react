import { useEffect, useRef, useState } from 'react';
import {
  SdBadge,
  SdButton,
  SdCoreProvider,
  SdGlobalErrorHandler,
  SdHighlight,
  SdInput,
  SdNoInternetInterceptor,
  SdServicesProvider,
  SdTimeDifferent,
  SdUnauthorizedInterceptor,
  readSdTokens,
  sdEmpty,
  sdIsExternalHttpUrl,
  sdIsSafeResourceUrl,
  sdSafeHtml,
  useSdApi,
  useSdFormat,
  useSdI18n,
  type SdApiFetch,
  type SdColorToken,
  type SdNumberFormat,
} from '@sdcorejs/react';
import { Choice, Playground, Snippet, Toggle } from './ui';

const zones = ['Asia/Ho_Chi_Minh', 'Asia/Tokyo', 'UTC'] as const;
const numbers = ['1.234.567,89', '1,234,567.89'] as const satisfies readonly SdNumberFormat[];

function Values({ missing, openedAt }: { missing: boolean; openedAt: Date }) {
  const format = useSdFormat();
  const at = missing ? null : '2026-12-17T16:30:00Z';
  const facts = [
    ['date', sdEmpty(format.date(at))],
    ['datetime', sdEmpty(format.datetime(at))],
    ['number', sdEmpty(format.number(missing ? null : 1234567.891))],
    ['SdTimeDifferent', missing ? sdEmpty(null) : <SdTimeDifferent value={openedAt} different="hour" />],
  ] as const;
  return (
    <dl className="demo-facts">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function FormatDemo() {
  const { language } = useSdI18n();
  const [zone, move] = useState<(typeof zones)[number]>('Asia/Ho_Chi_Minh');
  const [number, write] = useState<(typeof numbers)[number]>('1.234.567,89');
  const [missing, clear] = useState(false);
  const [openedAt] = useState(() => new Date());
  return (
    <>
      <Playground
        code={`const core = { timeZone: '${zone}', format: { number: '${number}' } };

// Bên trong <SdCoreProvider configuration={core}>
const format = useSdFormat();

format.datetime(order.createdAt);          // dd/MM/yyyy HH:mm:ss
format.date(order.createdAt, 'dd/MM');
format.number(order.total, 0);
sdEmpty(format.date(order.deliveredAt));   // "--" khi chưa có

<SdTimeDifferent value={order.createdAt} different="hour" />`}
        onReset={() => {
          move('Asia/Ho_Chi_Minh');
          write('1.234.567,89');
          clear(false);
        }}
        controls={
          <>
            <Choice label="timeZone" values={zones} value={zone} set={move} />
            <Choice label="format.number" values={numbers} value={number} set={write} />
            <Toggle label="Chưa có dữ liệu" value={missing} set={clear} />
          </>
        }
      >
        <SdCoreProvider configuration={{ language, timeZone: zone, format: { number } }}>
          <Values missing={missing} openedAt={openedAt} />
        </SdCoreProvider>
      </Playground>
      <h2>Không cần provider</h2>
      <p>
        Các hàm <code>sdFormatDate</code>, <code>sdFormatDatetime</code>, <code>sdFormatNumber</code>,{' '}
        <code>sdEmpty</code> và <code>sdView</code> dùng được ở mọi nơi, ví dụ khi tạo tệp. Chúng dùng giờ của
        máy và kiểu số <code>1,234,567.89</code>.
      </p>
      <Snippet code={`import { sdFormatDate, sdView, useSdFormat } from '@sdcorejs/react/pipes';`} />
    </>
  );
}

const states = ['Bình thường', 'Mất mạng', 'Bảo trì', 'Hết phiên'] as const;
type Network = (typeof states)[number];

function Request({ onAnswer }: { onAnswer: (text: string) => void }) {
  const api = useSdApi();
  return (
    <SdButton
      type="fill"
      color="primary"
      title="Tải đơn hàng"
      onClick={() => {
        api
          .get<string>('/example/orders', { dedupe: false })
          .then(onAnswer, () => onAnswer('Không tải được đơn hàng'));
      }}
    />
  );
}

export function ConnectionDemo() {
  const [state, change] = useState<Network>('Bình thường');
  const [answer, report] = useState('');
  const network = useRef<Network>(state);
  useEffect(() => {
    network.current = state;
  }, [state]);
  // Stable, so the services are created once.
  const [configuration] = useState(() => {
    const fetch: SdApiFetch = async () => {
      if (network.current === 'Mất mạng') throw new TypeError('Failed to fetch');
      const status = network.current === 'Bảo trì' ? 503 : network.current === 'Hết phiên' ? 401 : 200;
      return Response.json('Đã tải 12 đơn hàng', { status });
    };
    return {
      fetch,
      interceptors: [
        (context: ConstructorParameters<typeof SdNoInternetInterceptor>[0]) =>
          new SdNoInternetInterceptor(context),
        () => new SdUnauthorizedInterceptor({ signout: () => report('Phiên đã hết, mở trang đăng nhập') }),
      ],
    };
  });
  return (
    <>
      <Playground
        code={`const services = {
  interceptors: [
    (context) => new SdNoInternetInterceptor(context, { probeUrl: '/health.txt' }),
    () => new SdUnauthorizedInterceptor({ signout }),
  ],
};

<SdServicesProvider configuration={services}>
  <App />
</SdServicesProvider>`}
        onReset={() => {
          change('Bình thường');
          report('');
        }}
        feedback={answer}
        controls={
          <>
            <Choice label="Máy chủ" values={states} value={state} set={change} />
            <p className="note">
              Khi mất mạng, hãy tải đơn hàng rồi chuyển về Bình thường. Kết nối được kiểm tra lại sau mỗi 3
              giây.
            </p>
          </>
        }
      >
        <SdServicesProvider configuration={configuration}>
          <Request
            onAnswer={(text) =>
              report((before) => (before.startsWith('Phiên') && state === 'Hết phiên' ? before : text))
            }
          />
        </SdServicesProvider>
      </Playground>
      <h2>Tự viết một interceptor</h2>
      <p>
        Interceptor nhận mọi yêu cầu của <code>useSdApi</code>. Phần tử đầu tiên nằm ngoài cùng.
      </p>
      <Snippet
        code={`const withToken: SdApiInterceptorFactory = () => ({
  intercept(url, init, next) {
    const headers = new Headers(init.headers);
    headers.set('Authorization', 'Bearer ' + readToken());
    return next(url, { ...init, headers });
  },
});`}
      />
    </>
  );
}

export function ErrorHandlerDemo() {
  const [log, write] = useState('');
  const [handler] = useState(() => new SdGlobalErrorHandler());
  return (
    <>
      <Playground
        code={`function App() {
  useSdGlobalErrorHandler();
  return <Pages />;
}

// Hoặc bên ngoài React
const handler = new SdGlobalErrorHandler();
createRoot(root, { onUncaughtError: handler.handleError });`}
        onReset={() => write('')}
        feedback={log}
        controls={
          <p className="note">
            Sau khi phát hành bản mới, trang đang mở có thể không còn tải được tệp của bản cũ. Người dùng được
            hỏi trước khi tải lại trang.
          </p>
        }
      >
        <div className="demo-row">
          <SdButton
            title="Tệp của bản cũ"
            onClick={() => {
              handler.handleError(new TypeError('Failed to fetch dynamically imported module'));
              write('Bạn đã chọn ở lại trang');
            }}
          />
          <SdButton
            title="Lỗi khác"
            onClick={() => {
              handler.handleError(new Error('Ví dụ một lỗi chưa được xử lý'));
              write('Lỗi đã ghi vào console của trình duyệt');
            }}
          />
        </div>
      </Playground>
      <h2>Import</h2>
      <Snippet
        code={`import { SdGlobalErrorHandler, useSdGlobalErrorHandler } from '@sdcorejs/react/handlers';`}
      />
    </>
  );
}

const sample =
  '<p>Giao <b>trước 17h</b> <img src="x" onerror="alert(1)"><a href="javascript:alert(1)">Xem</a></p>';
const swatches = [
  'primary',
  'success-solid',
  'warning-solid',
  'error-solid',
  'text',
] as const satisfies readonly SdColorToken[];

export function UtilitiesDemo() {
  const [term, search] = useState<string | null>('duong');
  const [url, check] = useState<string | null>('https://ngan-hang.example@evil.example/dang-nhap');
  const [html, edit] = useState<string | null>(sample);
  const [colors, read] = useState<Partial<Record<SdColorToken, string>>>({});
  const host = useRef<HTMLDListElement>(null);
  return (
    <>
      <Playground
        code={`import {
  sdFindHighlightRanges, sdIsExternalHttpUrl, sdIsSafeResourceUrl,
} from '@sdcorejs/react/utilities/extensions';
import { readSdTokens } from '@sdcorejs/react/utilities/theme';
import { sdSafeHtml } from '@sdcorejs/react/pipes';

sdFindHighlightRanges('Đường Trần Phú', 'duong'); // [{ start: 0, end: 5 }]
sdIsExternalHttpUrl(url);
<p dangerouslySetInnerHTML={sdSafeHtml(order.note)} />
readSdTokens(chart, ['primary', 'success']);`}
        onReset={() => {
          search('duong');
          check('https://ngan-hang.example@evil.example/dang-nhap');
          edit(sample);
          read({});
        }}
        controls={
          <>
            <SdInput label="Tìm chữ" model={term} onModelChange={search} />
            <SdInput label="Địa chỉ" model={url} onModelChange={check} />
            <SdInput label="HTML" model={html} onModelChange={edit} />
            <SdButton
              title="Đọc màu của giao diện"
              onClick={() => read(readSdTokens(host.current, swatches))}
            />
          </>
        }
      >
        <dl className="demo-facts" ref={host}>
          <div>
            <dt>Tìm chữ</dt>
            <dd>
              <SdHighlight text="Đường Trần Phú, phường Dương Đông" term={term} />
            </dd>
          </div>
          <div>
            <dt>Mở ở thẻ mới</dt>
            <dd>
              <Verdict ok={sdIsExternalHttpUrl(url)} />
            </dd>
          </div>
          <div>
            <dt>Dùng làm ảnh hoặc tệp</dt>
            <dd>
              <Verdict ok={sdIsSafeResourceUrl(url)} />
            </dd>
          </div>
          <div>
            <dt>HTML sau khi lọc</dt>
            <dd>
              <code>{sdSafeHtml(html)?.__html ?? sdEmpty('')}</code>
            </dd>
          </div>
          <div>
            <dt>Màu</dt>
            <dd className="demo-swatches">
              {Object.entries(colors).map(([name, value]) => (
                <span key={name}>
                  <i style={{ background: value }} />
                  {name}
                </span>
              ))}
              {!Object.keys(colors).length && sdEmpty('')}
            </dd>
          </div>
        </dl>
      </Playground>
      <h2>Import</h2>
      <Snippet
        code={`import { SdUtilities, sdOpenExternal, sdSanitizeEditorHtml } from '@sdcorejs/react/utilities/extensions';`}
      />
    </>
  );
}

function Verdict({ ok }: { ok: boolean }) {
  return <SdBadge color={ok ? 'success' : 'error'} title={ok ? 'Được' : 'Từ chối'} />;
}
