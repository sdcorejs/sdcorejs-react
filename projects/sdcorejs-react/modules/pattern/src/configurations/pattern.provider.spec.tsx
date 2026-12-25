import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SdNavigationProvider } from '../../../../core/navigation.js';
import { SdApiHttpError, SdApiService } from '../../../../services/api/index.js';
import { SdServicesProvider } from '../../../../services/index.js';
import { SdPermissionGuard, useSdPermission } from '../../../permission/index.js';
import { PATTERN_MOCK_TIMEOUT_MS, patternApiSegments } from '../core/mock-api/mock-api.state.js';
import { PatternRuntime } from '../core/pattern-runtime.js';
import { forgetPatterns } from '../pattern.testing.js';
import { resolvePatternConfiguration, type SdPatternConfiguration } from './pattern.configuration.js';
import { SdPatternProvider } from './pattern.provider.js';

const host = () =>
  vi.fn(async () => new Response('{"ok":true}', { headers: { 'Content-Type': 'application/json' } }));
const runtime = (configuration: SdPatternConfiguration = {}, api = new SdApiService({ fetch: host() })) =>
  new PatternRuntime(resolvePatternConfiguration({ latencyMs: 0, storage: 'none', ...configuration }), api);
const fresh = { dedupe: false } as const;
const statusOf = (request: Promise<unknown>) =>
  request.then(
    () => 200,
    (error: unknown) => (error as SdApiHttpError).status,
  );

afterEach(() => {
  forgetPatterns();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('configuration of the patterns', () => {
  it('has defaults and drops the last slash of the address', () => {
    expect(resolvePatternConfiguration({ apiBaseUrl: '/api/pattern/' })).toEqual({
      mockApi: true,
      apiBaseUrl: '/api/pattern',
      latencyMs: 400,
      storage: 'session',
      forbiddenUrl: null,
    });
  });

  it('refuses an address that is not root-relative or HTTP(S), or carries a query', () => {
    expect(() => resolvePatternConfiguration({ apiBaseUrl: 'pattern-api' })).toThrow(/root-relative/);
    expect(() => resolvePatternConfiguration({ apiBaseUrl: '//cdn/pattern' })).toThrow(/root-relative/);
    expect(() => resolvePatternConfiguration({ apiBaseUrl: '/pattern-api?x=1' })).toThrow(/query/);
  });
});

describe('mock API of the patterns', () => {
  it('answers the requests of the patterns and passes others on', async () => {
    const outside = host();
    vi.stubGlobal('fetch', outside);
    const { api, mock } = runtime();
    expect(await api.get('/pattern-api/products/1')).toMatchObject({ id: '1', code: 'SP-001' });
    expect(outside).not.toHaveBeenCalled();
    expect(await (await mock!.fetch('/api/other', { method: 'GET' })).json()).toEqual({ ok: true });
    expect(outside).toHaveBeenCalledOnce();
  });

  it('simulates 500, 404 and 403 on every request', async () => {
    const { api, mock } = runtime();
    for (const failure of ['500', '404', '403'] as const) {
      mock!.setFailure(failure);
      expect(await statusOf(api.get('/pattern-api/products/1', fresh))).toBe(Number(failure));
    }
    expect(JSON.parse(sessionStorage.getItem('sd-pattern.mock-api')!)).toEqual({
      latencyMs: 0,
      failure: '403',
    });
  });

  it('fails a simulated timeout after the wait, without an answer', async () => {
    vi.useFakeTimers();
    const { api, mock } = runtime();
    mock!.setFailure('timeout');
    const settled = vi.fn();
    void statusOf(api.get('/pattern-api/products/1', fresh)).then(settled);
    await vi.advanceTimersByTimeAsync(PATTERN_MOCK_TIMEOUT_MS - 1);
    expect(settled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toHaveBeenCalledWith(0);
  });

  it('forces the read of one resource only', async () => {
    const { api, mock } = runtime();
    mock!.setReadOverride('products', { limit: 3 });
    expect(await api.get('/pattern-api/products', fresh)).toMatchObject({ total: 3 });
    expect(await api.get('/pattern-api/products/5', fresh)).toMatchObject({ id: '5' });
    mock!.setReadOverride('products', { mode: 'error' });
    expect(await statusOf(api.get('/pattern-api/products', fresh))).toBe(500);

    mock!.setReadOverride('products', { mode: 'loading' });
    const controller = new AbortController();
    const settled = vi.fn();
    const request = api
      .get('/pattern-api/products', { ...fresh, signal: controller.signal })
      .then(settled, settled);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(settled).not.toHaveBeenCalled();
    controller.abort();
    await request;
    expect(settled).toHaveBeenCalledOnce();
  });

  it('lets a retry of a failed read succeed, and leaves other reads alone', async () => {
    const { api, mock } = runtime();
    mock!.setReadOverride('customers/12/orders', { mode: 'error-once' });
    const [failed, other, documents] = await Promise.all([
      statusOf(api.get('/pattern-api/customers/12/orders', fresh)),
      api.get('/pattern-api/customers/39/orders', fresh),
      api.get('/pattern-api/customers/12/documents', fresh),
    ]);
    expect(failed).toBe(500);
    expect(other).toMatchObject({ total: 0 });
    expect(documents).toMatchObject({ total: 4 });
    expect(await api.get('/pattern-api/customers/12/orders', fresh)).toMatchObject({ total: 48 });
  });

  it('goes back to the first records', async () => {
    const { api, mock } = runtime({ storage: 'session' });
    await api.post('/pattern-api/products', { code: 'SP-NEW', name: 'Mới', price: 1000 });
    expect(await api.get('/pattern-api/products', fresh)).toMatchObject({ total: 37 });
    expect(await runtime({ storage: 'session' }).api.get('/pattern-api/products', fresh)).toMatchObject({
      total: 37,
    });
    await mock!.resetData();
    expect(await api.get('/pattern-api/products', fresh)).toMatchObject({ total: 36 });
  });

  it('leaves everything to the API of the application when it is off', async () => {
    const fetch = host();
    const api = new SdApiService({ fetch });
    const real = runtime({ mockApi: false, apiBaseUrl: 'https://api.example.com/pattern' }, api);
    expect(real.mock).toBeNull();
    expect(real.api).toBe(api);
  });

  it('knows its own addresses', () => {
    expect(patternApiSegments('/pattern-api/products/a%2Fb?x=1', '/pattern-api')).toEqual([
      'products',
      'a/b',
    ]);
    expect(patternApiSegments('/pattern-api', '/pattern-api/')).toEqual([]);
    expect(patternApiSegments('/pattern-apis/products', '/pattern-api')).toBeNull();
    expect(patternApiSegments('https://api.example.com/x', '/pattern-api')).toBeNull();
  });
});

describe('SdPatternProvider', () => {
  it('gives the screens the permissions of the sample role and opens `forbiddenUrl`', async () => {
    sessionStorage.setItem('sd-pattern.role', '"viewer"');
    const navigate = vi.fn();
    function Probe() {
      const { loaded, hasPermission, service } = useSdPermission();
      return loaded ? (
        <button onClick={() => service.forbid()}>
          {['PATTERN_PRODUCT_R_LIST', 'PATTERN_PRODUCT_C_CREATE']
            .map((code) => String(hasPermission(code)))
            .join()}
        </button>
      ) : null;
    }
    render(
      <SdServicesProvider>
        <SdNavigationProvider url="/pattern" onNavigate={navigate}>
          <SdPatternProvider configuration={{ forbiddenUrl: '/forbidden' }}>
            <SdPermissionGuard>
              <Probe />
            </SdPermissionGuard>
          </SdPatternProvider>
        </SdNavigationProvider>
      </SdServicesProvider>,
    );
    const button = await screen.findByRole('button', { name: 'true,false' });
    button.click();
    await waitFor(() => expect(navigate.mock.lastCall?.[0]).toBe('/forbidden'));
  });
});
