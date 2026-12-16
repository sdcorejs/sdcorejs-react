import '@testing-library/jest-dom/vitest';
import { ConfigProvider } from 'antd';
import { createRef, StrictMode } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { SdModal, type SdModalRef } from '../index.js';

it('mounts lazily, shares a pending request and emits once after close', async () => {
  const ref = createRef<SdModalRef>(),
    closed = vi.fn(),
    visibility = vi.fn();
  let answer!: (allow: boolean) => void;
  const guard = vi.fn(
    () =>
      new Promise<boolean>((resolve) => {
        answer = resolve;
      }),
  );
  render(
    <StrictMode>
      {/* jsdom has no CSS animation timeline. Playwright runs with motion enabled. */}
      <ConfigProvider theme={{ token: { motion: false } }}>
        <SdModal ref={ref} title="Edit" beforeClose={guard} onSdClosed={closed} onOpenChange={visibility}>
          Editor
        </SdModal>
      </ConfigProvider>
    </StrictMode>,
  );
  expect(screen.queryByText('Editor')).toBeNull();
  act(() => ref.current?.open());
  await waitFor(() => expect(screen.getByRole('dialog', { name: 'Edit' })).toBeVisible());
  const request = ref.current!.requestClose();
  expect(ref.current!.requestClose()).toBe(request);
  await Promise.resolve();
  expect(guard).toHaveBeenCalledTimes(1);
  await act(async () => {
    answer(true);
    expect(await request).toBe(true);
  });
  await waitFor(() => expect(closed).toHaveBeenCalledTimes(1));
  expect(visibility.mock.calls).toEqual([[true], [false]]);
  expect(ref.current?.isOpened).toBe(false);
});
it('reports errors without dismissing and ignores a stale guard after a new open', async () => {
  const ref = createRef<SdModalRef>(),
    error = vi.fn(),
    change = vi.fn();
  const reason = new Error('guard');
  let answer!: (allow: boolean) => void;
  const deferred = new Promise<boolean>((resolve) => {
    answer = resolve;
  });
  const guard = vi.fn<() => Promise<boolean>>().mockRejectedValueOnce(reason).mockReturnValue(deferred);
  function view(open: boolean) {
    return (
      <SdModal
        open={open}
        ref={ref}
        title="Update"
        beforeClose={guard}
        onSdCloseError={error}
        onOpenChange={change}
      />
    );
  }
  const app = render(view(true));
  expect(await ref.current?.requestClose()).toBe(false);
  expect(error).toHaveBeenCalledExactlyOnceWith(reason);
  const pending = ref.current!.requestClose();
  await Promise.resolve();
  app.rerender(view(false));
  app.rerender(view(true));
  answer(true);
  expect(await pending).toBe(false);
  expect(change).not.toHaveBeenCalled();
  expect(ref.current?.isOpened).toBe(true);
});
it('force close bypasses a refusing guard and cancels pending work on unmount', async () => {
  const ref = createRef<SdModalRef>(),
    change = vi.fn(),
    guard = vi.fn(() => false);
  const app = render(<SdModal ref={ref} open title="Update" beforeClose={guard} onOpenChange={change} />);
  expect(await ref.current?.requestClose()).toBe(false);
  act(() => ref.current?.forceClose());
  expect(change).toHaveBeenCalledExactlyOnceWith(false);
  const pending = ref.current!.requestClose();
  app.unmount();
  expect(await pending).toBe(false);
  expect(guard).toHaveBeenCalledTimes(1);
});
it('uses fixed widths by size and keeps the actions in a themed footer', async () => {
  const view = (width?: 'sm' | 'lg' | '480px') => (
    <ConfigProvider theme={{ token: { motion: false } }}>
      <SdModal open title="Edit" width={width} footer={<button>Save</button>}>
        Body
      </SdModal>
    </ConfigProvider>
  );
  const { rerender } = render(view('sm'));
  const width = () => document.querySelector<HTMLElement>('.ant-modal')!.style.getPropertyValue('width');
  expect(width()).toContain('520px');
  expect(screen.getByText('Save').closest('.sd-overlay-footer')).not.toBeNull();
  rerender(view('lg'));
  expect(width()).toContain('960px');
  rerender(view('480px'));
  expect(width()).toContain('480px');
});
