import { StrictMode, type ReactNode, useEffect, useState } from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import {
  SdServicesProvider,
  useSdApi,
  useSdServices,
  useSdStorage,
  useSdLoading,
  useSdCache,
  type SdApiFetch,
  type SdServices,
} from './index.js';

function Probe() {
  const services = useSdServices();
  const api = useSdApi();
  const cache = useSdCache();
  const loading = useSdLoading();
  const storage = useSdStorage();
  const [status, setStatus] = useState('ready');
  if (
    api !== services.api ||
    cache !== services.cache ||
    loading !== services.loading ||
    storage !== services.storage
  )
    throw new Error('Unexpected provider');
  return (
    <button
      onClick={() =>
        void api.get<string>('/orders', { loading: true }).then(setStatus, () => setStatus('failed'))
      }
    >
      {status}
    </button>
  );
}

describe('SdServicesProvider', () => {
  it('integrates loading, a typed response and error state with a component under StrictMode', async () => {
    const fetch = vi
      .fn<SdApiFetch>()
      .mockResolvedValueOnce(Response.json({ ok: false }))
      .mockResolvedValueOnce(Response.json('saved'));
    const tree = render(
      <StrictMode>
        <SdServicesProvider configuration={{ fetch }}>
          <Probe />
        </SdServicesProvider>
      </StrictMode>,
    );
    expect(fetch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('ready'));
    expect(document.body.getAttribute('aria-busy')).toBe('true');
    fireEvent.click(await screen.findByText('failed'));
    await screen.findByText('saved');
    expect(document.body.hasAttribute('aria-busy')).toBe(false);
    tree.unmount();
    await Promise.resolve();
    expect(document.querySelector('[data-sd-loading-styles]')).toBeNull();
  });

  it('isolates service instances and cancels a pending task when only one root is unmounted', async () => {
    const fetch = vi.fn<SdApiFetch>(() => new Promise(() => {}));
    const configuration = { fetch, document: null };
    function wrapper({ children }: { children: ReactNode }) {
      return <SdServicesProvider configuration={configuration}>{children}</SdServicesProvider>;
    }
    const a = renderHook(useSdServices, { wrapper }),
      b = renderHook(useSdServices, { wrapper });
    const prior = a.result.current;
    a.rerender();
    expect(a.result.current).toBe(prior);
    const entry = prior.cache.create('key');
    entry.set(1);
    expect(b.result.current.cache.create('key').has()).toBe(false);
    const pending = prior.api.get('/pending');
    a.unmount();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetch.mock.calls[0]![1].signal?.aborted).toBe(true);
    expect(entry.get).toThrow(/destroyed/);
    expect(b.result.current.cache.create('key').has()).toBe(false);
    b.unmount();
  });

  it('renders safely on the server without initiating requests and rejects missing scopes', () => {
    expect(() => renderToString(<Probe />)).toThrow(/SdServicesProvider/);
    const fetch = vi.fn<SdApiFetch>();
    expect(
      renderToString(
        <SdServicesProvider configuration={{ fetch, document: null }}>
          <Probe />
        </SdServicesProvider>,
      ),
    ).toContain('ready');
    expect(fetch).not.toHaveBeenCalled();
  });
});

it('shares one set of messages and questions with an inner provider', async () => {
  const scopes: Record<string, SdServices> = {};
  function Read({ name }: { name: string }) {
    const services = useSdServices();
    useEffect(() => {
      scopes[name] = services;
    });
    return null;
  }
  const view = (inner: boolean) => (
    <SdServicesProvider>
      <Read name="outer" />
      {inner && (
        <SdServicesProvider>
          <Read name="inner" />
        </SdServicesProvider>
      )}
    </SdServicesProvider>
  );
  const { rerender } = render(view(true));
  const { outer, inner } = scopes;
  for (const name of ['notify', 'confirm', 'viewport', 'unsavedChanges'] as const)
    expect(inner![name]).toBe(outer![name]);
  expect(inner!.cache).not.toBe(outer!.cache);
  expect(document.querySelectorAll('.sd-notify')).toHaveLength(1);
  rerender(view(false));
  await act(() => Promise.resolve());
  act(() => outer!.notify.success('Saved'));
  expect(document.querySelectorAll('.sd-toast')).toHaveLength(1);
  expect(outer!.viewport.closed).toBe(false);
});
