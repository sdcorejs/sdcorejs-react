import { useState, useRef, useEffect, useMemo } from 'react';
import { SdServicesProvider, useSdServices, type SdServicesConfiguration, SdButton } from '@sdcorejs/react';
import { Playground, Snippet, Toggle } from './ui';

function Requests({ fail, onFail }: { fail: boolean; onFail: (value: boolean) => void }) {
  const { api, storage } = useSdServices();
  const active = useRef<AbortController | null>(null);
  const [status, report] = useState('Chưa có yêu cầu');
  const [busy, loading] = useState(false);
  const [persist, remember] = useState(false);
  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );
  async function load() {
    if (active.current) return;
    const request = new AbortController();
    active.current = request;
    loading(true);
    report('Đang tải');
    try {
      const rows = await api.get<{ id: number; name: string }[]>('/example/customers', {
        signal: request.signal,
        dedupe: false,
        loading: '#service-host',
        timeout: 3000,
        retry: { attempts: 1, delayMs: 80 },
      });
      if (request.signal.aborted) return;
      if (persist) {
        const value = storage.create<number>('lastCount');
        try {
          value.set(rows.length);
        } finally {
          value.destroy();
        }
      }
      report(rows.map((r) => r.name).join(' · '));
    } catch {
      if (active.current === request) report(request.signal.aborted ? 'Đã hủy' : 'Không thể tải dữ liệu');
    } finally {
      if (active.current === request) {
        active.current = null;
        loading(false);
      }
    }
  }
  function reset() {
    active.current?.abort();
    active.current = null;
    loading(false);
    remember(false);
    onFail(false);
    report('Chưa có yêu cầu');
    const value = storage.create<number>('lastCount');
    try {
      value.remove();
    } finally {
      value.destroy();
    }
  }
  const code = `import { useSdApi } from '@sdcorejs/react/services';

function useReadCustomers() {
  const api = useSdApi();
  return (signal: AbortSignal) => api.get<{id: number, name: string}[]>(
    '/example/customers',
    { signal, dedupe: false, timeout: 3000, retry: { attempts: 1, delayMs: 80 } }
  );
}`;
  return (
    <>
      <Playground
        controls={
          <>
            <Toggle label="Giả lập lỗi 503" value={fail} set={onFail} />
            <Toggle label="Lưu số bản ghi" value={persist} set={remember} />
          </>
        }
        feedback={status}
        code={code}
        onReset={reset}
      >
        <div className="request-example">
          <div id="service-host">
            <SdButton
              key={fail ? 'simulated-error' : 'customers'}
              title="Tải khách hàng"
              color="primary"
              type="fill"
              disabled={busy}
              onClick={() => void load()}
            />
          </div>
          <SdButton
            key={busy ? 'cancel' : 'idle'}
            title="Hủy yêu cầu"
            disabled={!busy}
            onClick={() => active.current?.abort()}
          />
        </div>
      </Playground>
      <p className="note">
        Bản thử dùng dữ liệu mẫu ngay trong trình duyệt. Lỗi 503 được thử lại một lần. Nếu bật lưu, ứng dụng
        chỉ ghi số bản ghi vào vùng lưu trữ của ví dụ. Nút đặt lại xóa giá trị này.
      </p>
      <h2>Phạm vi dịch vụ</h2>
      <Snippet
        code={`import { SdServicesProvider } from '@sdcorejs/react/services';

const configuration = {
  storage: { namespace: 'example' },
  cache: { namespace: 'example' },
  fetch: async () => Response.json([{ id: 1, name: 'An' }])
};

export function App() {
  return <SdServicesProvider configuration={configuration}>
    <Customers />
  </SdServicesProvider>;
}`}
      />
      <p>
        Giữ cấu hình ổn định khi render. Khi người dùng đổi tài khoản, tạo phạm vi mới với namespace riêng.
        Truyền AbortSignal nếu thành phần có thể đóng khi đang tải.
      </p>
      <h2>Cache và lưu trữ</h2>
      <Snippet
        code={`const { cache, storage } = useSdServices();

async function refresh() {
  const users = cache.create<string[]>('users', { ttlMs: 60000 });
  const count = storage.create<number>('lastCount');
  try {
    const rows = await users.load(async () => ['An', 'Bình']);
    count.set(rows.length);
  } finally {
    count.destroy();
    users.release();
  }
}`}
      />
    </>
  );
}

export default function ServiceDemo() {
  const [fail, change] = useState(false);
  const simulate = useRef(false);
  const configuration = useMemo<SdServicesConfiguration>(
    () => ({
      storage: { namespace: 'sd-showcase-local' },
      fetch: (_url, { signal }) =>
        new Promise((resolve, reject) => {
          function abort() {
            clearTimeout(timer);
            reject(new DOMException('Aborted', 'AbortError'));
          }
          const timer = setTimeout(() => {
            signal?.removeEventListener('abort', abort);
            resolve(
              simulate.current
                ? new Response(null, { status: 503 })
                : Response.json([
                    { id: 1, name: 'Nguyễn Hà' },
                    { id: 2, name: 'Mai Chi' },
                  ]),
            );
          }, 520);
          if (signal?.aborted) abort();
          else signal?.addEventListener('abort', abort, { once: true });
        }),
    }),
    [],
  );
  return (
    <SdServicesProvider configuration={configuration}>
      <Requests
        fail={fail}
        onFail={(value) => {
          simulate.current = value;
          change(value);
        }}
      />
    </SdServicesProvider>
  );
}
