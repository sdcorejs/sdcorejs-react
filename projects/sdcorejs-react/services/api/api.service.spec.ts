import { afterEach, describe, it, expect, expectTypeOf, vi } from 'vitest';
import {
  SdApiService,
  SdApiError,
  SdApiHttpError,
  type SdApiFetch,
  type ISdApiConfiguration,
} from './index.js';

const clients: SdApiService[] = [];
function client(fetch: SdApiFetch, options: Omit<ISdApiConfiguration, 'fetch'> = {}) {
  const api = new SdApiService({ ...options, fetch });
  clients.push(api);
  return api;
}

afterEach(() => {
  for (const api of clients.splice(0)) api.destroy();
  vi.useRealTimers();
});

describe('SdApiService', () => {
  it('uses an injected fetch and forwards typed params, headers, body and credentials', async () => {
    const fetch = vi.fn<SdApiFetch>(async () => Response.json({ count: 2 }));
    const api = client(fetch);
    const result = await api.post<{ count: number }>(
      '/items?page=1#list',
      { name: 'Alex' },
      {
        params: { filters: [0, 1], enabled: false },
        withCredentials: true,
        headers: { 'X-Ids': ['A', 'B'] },
      },
    );
    expectTypeOf(result).toEqualTypeOf<{ count: number }>();
    expect(result.count).toBe(2);
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('/items?page=1&filters=0&filters=1&enabled=false#list');
    expect(init).toMatchObject({ method: 'POST', credentials: 'include', body: '{"name":"Alex"}' });
    expect(new Headers(init.headers).get('X-Ids')).toBe('A, B');
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
    await api.put('/items', {});
    await api.patch('/items', {});
    await api.delete('/items');
    expect(fetch.mock.calls.map(([, init]) => init.method)).toEqual(['POST', 'PUT', 'PATCH', 'DELETE']);
  });

  it('returns text, array buffers, blobs, empty results and JSON parse failures', async () => {
    const fetch = vi.fn<SdApiFetch>(async () => new Response('hi'));
    const api = client(fetch);
    await expect(api.get('/file', { responseType: 'text' })).resolves.toBe('hi');
    const data = await api.get<ArrayBuffer>('/file', { responseType: 'arraybuffer' });
    expect([...new Uint8Array(data)]).toEqual([104, 105]);
    expect((await api.get<Blob>('/file', { responseType: 'blob' })).size).toBe(2);
    fetch.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(api.delete('/file')).resolves.toBeNull();
    const page = await api.get('/file').catch((error: unknown) => error);
    expect(page).toBeInstanceOf(SdApiHttpError);
    expect(page).toMatchObject({ status: 200, body: 'hi' });
    fetch.mockResolvedValueOnce(new Response(`)]}',\n{"a":1}`));
    await expect(api.get('/guarded')).resolves.toEqual({ a: 1 });
    await expect(api.get('')).rejects.toThrow(/Invalid URL/);
  });

  it('asks for JSON unless the call names another type, and writes a space as %20', async () => {
    const fetch = vi.fn<SdApiFetch>(async () => Response.json(null));
    const api = client(fetch);
    await api.get('/a', { params: { q: 'a b+c' } });
    await api.get('/b', { headers: { accept: 'text/csv' } });
    expect(fetch.mock.calls[0]![0]).toBe('/a?q=a%20b%2Bc');
    expect(fetch.mock.calls.map(([, init]) => new Headers(init.headers).get('Accept'))).toEqual([
      'application/json, text/plain, */*',
      'text/csv',
    ]);
  });

  it('shares requests that name the same parameters in another order', async () => {
    const fetch = vi.fn<SdApiFetch>(async () => Response.json(1));
    const api = client(fetch);
    await Promise.all([
      api.get('/a', { params: { x: 1, y: 2 } }),
      api.get('/a', { params: { y: 2, x: 1 } }),
      api.get('/a?y=2', { params: { x: 1 } }),
    ]);
    expect(fetch).toHaveBeenCalledTimes(1);
    await Promise.all([
      api.get('/b', { params: { x: [1, 2] } }),
      api.get('/b', { params: { x: [2, 1] } }),
      api.get('/b#top', { params: { x: [1, 2] } }),
    ]);
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it('has no time limit with a timeout of zero', async () => {
    vi.useFakeTimers();
    const fetch: SdApiFetch = () =>
      new Promise((resolve) => setTimeout(() => resolve(Response.json('late')), 300_000));
    const call = client(fetch).get('/slow', { timeout: 0 });
    await vi.advanceTimersByTimeAsync(300_000);
    await expect(call).resolves.toBe('late');
  });

  it('selects the longest origin and path-segment match, waits for hooks then maps', async () => {
    const order: string[] = [];
    const fetch = vi.fn<SdApiFetch>(async (_url, init) => {
      order.push(new Headers(init.headers).get('X-Scope') ?? 'public');
      return Response.json({ value: 1 });
    });
    const api = client(fetch, { handlers: [{ hosts: ['https://fixture.test'], mapResponse: () => 2 }] });
    const unregister = api.registry.register({
      handlers: [
        {
          hosts: ['', 'https://fixture.test/v1/'],
          intercept: () => {
            order.push('intercept');
            return { setHeaders: { 'X-Scope': 'v1' } };
          },
          beforeRemote: async () => {
            await Promise.resolve();
            order.push('before');
          },
          afterRemote: async (response) => {
            await Promise.resolve();
            order.push(response instanceof Response ? 'after' : 'error');
          },
          mapResponse: (data: { value: number }) => {
            order.push('map');
            return data.value;
          },
        },
      ],
    });
    await expect(api.get('https://fixture.test/v1/items')).resolves.toBe(1);
    expect(order).toEqual(['intercept', 'before', 'v1', 'after', 'map']);
    await expect(api.get('https://fixture.test/v1beta')).resolves.toBe(2);
    await expect(api.get('https://fixture.test.invalid/v1')).resolves.toEqual({ value: 1 });
    unregister();
    unregister();
    await expect(api.get('https://fixture.test/v1/items')).resolves.toBe(2);
    expect(order.slice(5)).toEqual(['public', 'public', 'public']);
  });

  it('separates business envelopes, HTTP failures and rejected transports without replaying errors', async () => {
    const fetch = vi
      .fn<SdApiFetch>()
      .mockResolvedValueOnce(Response.json({ ok: false, message: 'Denied' }))
      .mockResolvedValueOnce(new Response('Missing', { status: 404 }))
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(Response.json({ ok: true }));
    const api = client(fetch, {
      handlers: [
        {
          hosts: ['/items'],
          afterRemote: (result) => {
            if (result instanceof Error) throw new Error('secondary');
          },
        },
      ],
    });
    await expect(api.get('/items')).rejects.toMatchObject({
      name: 'SdApiError',
      message: 'Denied',
      body: { ok: false, message: 'Denied' },
    });
    await expect(api.get('/items')).rejects.toMatchObject({
      name: 'SdApiHttpError',
      status: 404,
      body: 'Missing',
    });
    await expect(api.get('/items')).rejects.toMatchObject({ status: 0 });
    await expect(api.get('/items')).resolves.toEqual({ ok: true });
    expect(new SdApiError({ ok: false }).message).toContain('ok: false');
  });

  it('deduplicates by request, window and intercepted headers, replaying only after success', async () => {
    vi.useFakeTimers();
    let scope = 'A';
    const fetch = vi.fn<SdApiFetch>(async () => Response.json([1]));
    const api = client(fetch, {
      handlers: [{ hosts: ['/items'], intercept: () => ({ setHeaders: { 'X-Scope': scope } }) }],
    });
    await Promise.all([api.get('/items'), api.get('/items')]);
    await vi.advanceTimersByTimeAsync(999);
    await api.get('/items');
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await api.get('/items');
    scope = 'B';
    await api.get('/items');
    await api.get('/items', { dedupeWindowMs: 0 });
    await api.get('/items', { dedupeWindowMs: 0 });
    expect(fetch).toHaveBeenCalledTimes(5);
    await Promise.all([api.post('/items', {}), api.post('/items', {})]);
    expect(fetch).toHaveBeenCalledTimes(7);
    await Promise.all([
      api.post('/items', { a: 1, b: 2 }, { dedupe: true }),
      api.post('/items', { b: 2, a: 1 }, { autoCache: true }),
    ]);
    expect(fetch).toHaveBeenCalledTimes(8);
    api.destroy();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('shares an in-flight GET while allowing individual cancellation and removing listeners', async () => {
    let finish!: (response: Response) => void;
    const fetch = vi.fn<SdApiFetch>(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const api = client(fetch);
    const a = new AbortController(),
      b = new AbortController();
    const remove = vi.spyOn(b.signal, 'removeEventListener');
    const first = api.get('/list', { signal: a.signal }),
      second = api.get('/list', { signal: b.signal });
    a.abort();
    await expect(first).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetch.mock.calls[0]![1].signal?.aborted).toBe(false);
    finish(Response.json([1]));
    await expect(second).resolves.toEqual([1]);
    expect(remove).toHaveBeenCalledWith('abort', expect.any(Function));
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('cancels the final caller immediately and discards late results from a non-cooperating transport', async () => {
    let finish!: (response: Response) => void;
    const fetch = vi
      .fn<SdApiFetch>()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      )
      .mockResolvedValueOnce(Response.json('fresh'));
    const mapResponse = vi.fn((value: unknown) => value);
    const api = client(fetch, { handlers: [{ hosts: ['/list'], mapResponse }] });
    const controller = new AbortController();
    const options = { cacheOption: { ttlMs: 500 }, signal: controller.signal };
    const request = api.get('/list', options);
    controller.abort();
    await expect(request).rejects.toMatchObject({ name: 'AbortError' });
    await expect(api.get('/list', options)).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetch.mock.calls[0]![1].signal?.aborted).toBe(true);
    finish(Response.json('stale'));
    await expect(api.get('/list', { cacheOption: options.cacheOption })).resolves.toBe('fresh');
    expect(mapResponse).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('retries transient GET failures using bounded exponential delays', async () => {
    vi.useFakeTimers();
    const fetch = vi
      .fn<SdApiFetch>()
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(Response.json('done'));
    const request = client(fetch).get('/retry', {
      retry: { attempts: 2, delayMs: 10, backoff: 2 },
      dedupeWindowMs: 0,
    });
    await vi.advanceTimersByTimeAsync(9);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(20);
    expect(fetch).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    await expect(request).resolves.toBe('done');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('requires mutation retry opt-in and calls custom predicates with one-based attempts', async () => {
    const fetch = vi.fn<SdApiFetch>(async () => new Response('conflict', { status: 409 }));
    const api = client(fetch);
    const retryWhen = vi.fn((_error: unknown, attempt: number) => attempt === 1);
    const retry = { attempts: 9, retryWhen };
    await expect(api.post('/items', 1, { retry })).rejects.toBeInstanceOf(SdApiHttpError);
    expect(fetch).toHaveBeenCalledTimes(1);
    await expect(api.post('/items', 1, { retry: { ...retry, mutations: true } })).rejects.toMatchObject({
      status: 409,
    });
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(retryWhen.mock.calls.map(([, attempt]) => attempt)).toEqual([1, 2]);
  });

  it('handles timeouts and cancels a retry backoff on destruction', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn<SdApiFetch>(() => new Promise(() => {}));
    const api = client(fetch);
    const failed = expect(api.get('/items', { timeout: 20 })).rejects.toMatchObject({ name: 'TimeoutError' });
    await vi.advanceTimersByTimeAsync(20);
    await failed;
    expect(fetch.mock.calls[0]![1].signal?.aborted).toBe(true);
    const pending = api.get('/items', { timeout: 5, retry: { attempts: 2, delayMs: 20 } });
    const aborted = expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    await vi.advanceTimersByTimeAsync(6);
    api.destroy();
    await aborted;
    await vi.advanceTimersByTimeAsync(100);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
    await expect(api.get('/after')).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('treats cached undefined as present and bypasses binary identities', async () => {
    const fetch = vi.fn<SdApiFetch>(async () => Response.json({}));
    const api = client(fetch, { handlers: [{ hosts: ['/cached'], mapResponse: () => undefined }] });
    const options = { cacheOption: { version: 1 }, dedupe: false };
    await api.get('/cached', options);
    await expect(api.get('/cached', options)).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(1);
    await api.post('/cached', new FormData(), options);
    await api.post('/cached', new FormData(), options);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('uploads one named file and lets the browser set the multipart boundary', async () => {
    const fetch = vi.fn<SdApiFetch>(async () => Response.json('uploaded'));
    const api = client(fetch, {
      handlers: [{ hosts: ['/upload'], intercept: () => ({ setHeaders: { 'Content-Type': 'text/plain' } }) }],
    });
    await expect(api.uploadFile('/upload', null)).resolves.toBeNull();
    await expect(api.uploadFile('/upload', new File(['abc'], 'README'))).rejects.toThrow(
      'Invalid file extension',
    );
    await expect(api.uploadFile('/upload', new File(['abc'], 'demo.txt'))).resolves.toBe('uploaded');
    expect(fetch).toHaveBeenCalledTimes(1);
    const init = fetch.mock.calls[0]![1];
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get('file')).toMatchObject({ name: 'demo.txt' });
    expect(new Headers(init.headers).has('Content-Type')).toBe(false);
  });
});
