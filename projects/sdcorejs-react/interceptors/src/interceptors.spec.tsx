import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../core/index.js';
import {
  SdServicesProvider,
  useSdServices,
  type SdApiFetch,
  type SdApiInterceptorFactory,
  type SdServices,
  type SdServicesConfiguration,
} from '../../services/index.js';
import { SdNoInternetInterceptor, SdUnauthorizedInterceptor, type SdNoInternetOption } from '../index.js';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

function setup(configuration: SdServicesConfiguration) {
  let services!: SdServices;
  const Capture = () => {
    services = useSdServices();
    return null;
  };
  const view = (language: 'vi' | 'en') => (
    <StrictMode>
      <SdCoreProvider configuration={{ language }}>
        <SdServicesProvider configuration={configuration}>
          <Capture />
        </SdServicesProvider>
      </SdCoreProvider>
    </StrictMode>
  );
  const { rerender, unmount } = render(view('en'));
  return { services, unmount, speak: (language: 'vi' | 'en') => rerender(view(language)) };
}
const toasts = () => [...document.querySelectorAll<HTMLElement>('.sd-toast')];
const refused = () => Promise.reject(new TypeError('Failed to fetch'));

it('runs the interceptors in order around every attempt and stops them with the provider', async () => {
  const calls: string[] = [];
  const named =
    (name: string): SdApiInterceptorFactory =>
    () => ({
      async intercept(url, init, next) {
        calls.push(`${name} before`);
        const response = await next(url + name, init);
        calls.push(`${name} after`);
        return response;
      },
      destroy: () => void calls.push(`${name} destroyed`),
    });
  const fetch = vi
    .fn<SdApiFetch>()
    .mockResolvedValueOnce(new Response(null, { status: 502 }))
    .mockResolvedValueOnce(Response.json('ok'));
  const { services, unmount } = setup({ fetch, interceptors: [named('a'), named('b')] });
  const answer = services.api.get('/x', { retry: { attempts: 1 } });
  await pass(5000);
  await expect(answer).resolves.toBe('ok');
  const attempt = ['a before', 'b before', 'b after', 'a after'];
  expect(calls).toEqual([...attempt, ...attempt]);
  expect(fetch).toHaveBeenLastCalledWith('/xab', expect.anything());
  unmount();
  await pass(0);
  expect(calls.slice(8)).toEqual(['a destroyed', 'b destroyed']);
});

describe('SdUnauthorizedInterceptor', () => {
  it('signs out once for failures within three seconds and keeps the error', async () => {
    const signout = vi.fn();
    const fetch: SdApiFetch = async (url) => new Response(null, { status: url === '/public' ? 204 : 401 });
    const { services } = setup({ fetch, interceptors: [() => new SdUnauthorizedInterceptor({ signout })] });
    const fail = (url: string) => expect(services.api.get(url)).rejects.toMatchObject({ status: 401 });
    await Promise.all([fail('/a'), fail('/b')]);
    await services.api.get('/public');
    await fail('/c');
    expect(signout).toHaveBeenCalledOnce();
    await pass(2999);
    await fail('/d');
    expect(signout).toHaveBeenCalledOnce();
    await pass(1);
    await fail('/e');
    expect(signout).toHaveBeenCalledTimes(2);
  });
});

describe('SdNoInternetInterceptor', () => {
  const probeUrl = '/health.txt';
  function offline(option: SdNoInternetOption = {}) {
    const fetch = vi.fn<SdApiFetch>(refused);
    const create: SdApiInterceptorFactory = (context) =>
      new SdNoInternetInterceptor(context, { probeUrl, ...option });
    return {
      fetch,
      probes: () => fetch.mock.calls.filter(([url]) => url === probeUrl).length,
      ...setup({ fetch, interceptors: [create] }),
    };
  }
  const online = async (url: string) =>
    url === probeUrl ? new Response(null, { status: 404 }) : Response.json('ok');

  it('waits for the connection and says when it is back', async () => {
    const reload = vi.fn();
    const { fetch, probes, services, speak } = offline({ reload });
    const fail = (url: string) => expect(services.api.get(url)).rejects.toMatchObject({ status: 0 });
    await act(() => Promise.all([fail('/a'), fail('/b')]));
    expect(probes()).toBe(1);
    expect(fetch).toHaveBeenCalledWith(probeUrl, expect.objectContaining({ cache: 'no-store' }));
    expect(toasts()).toHaveLength(1);
    expect(toasts()[0]).toHaveTextContent('No network connection. Waiting for connection...');
    await pass(9000);
    expect(probes()).toBe(4);
    expect(toasts()).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Reload page' }));
    expect(reload).toHaveBeenCalledOnce();
    // The action closes its message. An application that does not reload still hears about the connection.
    await pass(200);
    expect(toasts()).toHaveLength(0);
    speak('vi');
    // Any answer proves a connection, a missing file too.
    fetch.mockImplementation(online);
    await pass(3000);
    expect(toasts()).toHaveLength(1);
    expect(toasts()[0]).toHaveTextContent('Kết nối đã được khôi phục!');
    await pass(5000);
    // The message slides out.
    await pass(200);
    expect(toasts()).toHaveLength(0);
    expect(probes()).toBe(5);
    await expect(services.api.get('/c')).resolves.toBe('ok');
  });
  it('separates a request the browser blocked from a lost connection', async () => {
    const { fetch, probes, services } = offline();
    fetch.mockImplementation((url) => (url === probeUrl ? online(url) : refused()));
    await expect(services.api.get('/a')).rejects.toMatchObject({ status: 0 });
    await pass(500);
    expect(toasts()[0]).toHaveTextContent('Cannot connect to server');
    await expect(services.api.get('/b')).rejects.toMatchObject({ status: 0 });
    expect(probes()).toBe(2);
  });
  it('reports maintenance once for requests that fail together', async () => {
    const { fetch, probes, services } = offline();
    fetch.mockImplementation(async () => new Response(null, { status: 503 }));
    const fail = (url: string) => expect(services.api.get(url)).rejects.toMatchObject({ status: 503 });
    await Promise.all([fail('/a'), fail('/b')]);
    await pass(500);
    expect(toasts()).toHaveLength(1);
    expect(toasts()[0]).toHaveTextContent('Server is under maintenance');
    expect(probes()).toBe(0);
  });
  it('ignores a request the caller cancelled', async () => {
    const { fetch, probes, services } = offline();
    fetch.mockImplementation(
      (_, init) =>
        new Promise((_resolve, reject) =>
          init.signal?.addEventListener('abort', () => reject(new TypeError('Aborted'))),
        ),
    );
    const request = new AbortController();
    const answer = expect(services.api.get('/a', { signal: request.signal })).rejects.toThrow();
    request.abort();
    await answer;
    await pass(5000);
    expect(probes()).toBe(0);
    expect(toasts()).toHaveLength(0);
  });
  it('stops with the provider', async () => {
    const { probes, services, unmount } = offline();
    await act(() => expect(services.api.get('/a')).rejects.toMatchObject({ status: 0 }));
    unmount();
    await pass(10_000);
    expect(probes()).toBe(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});
