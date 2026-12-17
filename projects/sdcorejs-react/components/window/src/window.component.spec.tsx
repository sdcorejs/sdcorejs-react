import '@testing-library/jest-dom/vitest';
import { createRef, StrictMode } from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { SdModalResizable } from '../../modal-resizable/index.js';
import { SdWindow, type SdWindowProps, type SdWindowRef } from '../index.js';
import { placement } from './window-stack.js';

const win = (name: string) => screen.getByRole('dialog', { name });
function Page(props: SdWindowProps) {
  return (
    <StrictMode>
      <button>Row</button>
      <SdWindow title="Order" footerRight={<button>Save</button>} {...props}>
        <input aria-label="Note" />
      </SdWindow>
    </StrictMode>
  );
}

it('opens beside the page, takes focus and gives it back', async () => {
  const user = userEvent.setup();
  const ref = createRef<SdWindowRef>();
  const closed = vi.fn();
  const change = vi.fn();
  render(<Page ref={ref} autoId="order" onSdClosed={closed} onOpenChange={change} />);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(await ref.current?.requestClose()).toBe(false);
  await user.click(screen.getByRole('button', { name: 'Row' }));
  act(() => ref.current?.open());
  const panel = win('Order');
  expect(panel).toHaveFocus();
  expect(panel).toHaveAttribute('aria-modal', 'false');
  expect(panel).toHaveAttribute('data-autoid', 'components-window-order');
  expect(panel.parentElement).toBe(document.body);
  await user.click(screen.getByRole('button', { name: 'Đóng' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('button', { name: 'Row' })).toHaveFocus();
  expect(closed).toHaveBeenCalledTimes(1);
  expect(change.mock.calls).toEqual([[true], [false]]);
});

it('leaves the focus of a user who went back to the page', () => {
  const ref = createRef<SdWindowRef>();
  render(
    <>
      <Page ref={ref} />
      <input aria-label="Search" />
    </>,
  );
  screen.getByRole('button', { name: 'Row' }).focus();
  act(() => ref.current?.open());
  act(() => screen.getByRole('textbox', { name: 'Search' }).focus());
  act(() => ref.current?.close());
  expect(screen.getByRole('textbox', { name: 'Search' })).toHaveFocus();
});

it('folds, fills and returns to its size on the next opening', async () => {
  const user = userEvent.setup();
  const ref = createRef<SdWindowRef>();
  render(<Page ref={ref} />);
  act(() => ref.current?.open());
  const note = screen.getByRole('textbox');
  note.focus();
  act(() => ref.current?.minimize());
  expect(win('Order')).toHaveAttribute('data-minimized', 'true');
  expect(screen.getByRole('button', { name: 'Khôi phục' })).toHaveFocus();
  await user.click(screen.getByRole('button', { name: 'Toàn màn hình' }));
  expect([ref.current?.isMinimized, ref.current?.isFullscreen]).toEqual([false, true]);
  expect(screen.getByRole('button', { name: 'Thoát toàn màn hình' })).toBeVisible();
  act(() => ref.current?.toggleFullscreen());
  expect(ref.current?.isFullscreen).toBe(false);
  act(() => ref.current?.minimize());
  act(() => ref.current?.forceClose());
  act(() => ref.current?.open());
  expect(win('Order')).toHaveAttribute('data-minimized', 'false');
});

it('guards closing and reports a failure', async () => {
  const ref = createRef<SdWindowRef>();
  const failed = vi.fn();
  const guard = vi
    .fn<() => Promise<boolean>>()
    .mockResolvedValueOnce(false)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(true);
  render(<Page ref={ref} beforeClose={guard} onSdCloseError={failed} />);
  act(() => ref.current?.open());
  for (const expected of [false, false, true])
    await act(async () => expect(await ref.current?.requestClose()).toBe(expected));
  expect(failed).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('closes with Escape only on request and not from an open list', async () => {
  const user = userEvent.setup();
  const ref = createRef<SdWindowRef>();
  const { rerender } = render(<Page ref={ref} />);
  act(() => ref.current?.open());
  await user.keyboard('{Escape}');
  expect(win('Order')).toBeVisible();
  rerender(
    <Page
      ref={ref}
      disableEscapeClose={false}
      headerRight={<i role="combobox" aria-expanded tabIndex={0} />}
    />,
  );
  screen.getByRole('combobox').focus();
  await user.keyboard('{Escape}');
  expect(win('Order')).toBeVisible();
  win('Order').focus();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('covers the body while it loads and keeps the editing flag', () => {
  const ref = createRef<SdWindowRef>();
  const editing = vi.fn();
  render(<Page ref={ref} onEditingChanged={editing} />);
  act(() => ref.current?.open());
  screen.getByRole('textbox').focus();
  act(() => ref.current?.startLoading());
  expect(win('Order')).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByRole('status')).toHaveTextContent('Đang tải chi tiết');
  expect(screen.getByLabelText('Note').closest('[inert]')).not.toBeNull();
  expect(screen.getByRole('button', { name: 'Thu nhỏ' })).toHaveFocus();
  act(() => ref.current?.stopLoading());
  expect(screen.getByLabelText('Note').closest('[inert]')).toBeNull();
  act(() => ref.current?.toggleEditable());
  expect(ref.current?.isEditing).toBe(true);
  expect(editing.mock.calls).toEqual([[true]]);
});

it('places windows side by side and raises the one in use', async () => {
  const user = userEvent.setup();
  const view = (first: boolean) => (
    <>
      <SdWindow open={first} title="One" width="400px">
        1
      </SdWindow>
      <SdWindow open title="Two" width="30%">
        2
      </SdWindow>
    </>
  );
  const { rerender } = render(view(true));
  expect(win('Two').style.zIndex).toBe('999');
  expect(win('One').style.zIndex).toBe('998');
  await user.click(screen.getByText('1'));
  expect(win('One').style.zIndex).toBe('999');
  const place = win('Two').style.insetInlineEnd;
  rerender(view(false));
  expect(win('Two').style.insetInlineEnd).not.toBe(place);
});

it('computes the place from the windows before it', () => {
  const panel = document.body;
  const base = { panel, minimized: false, fullscreen: false };
  const windows = [
    { ...base, id: 'a', width: '400px' },
    { ...base, id: 'b', width: '30%', fullscreen: true },
    { ...base, id: 'c', width: '500px', minimized: true },
    { ...base, id: 'd', width: '20rem' },
  ];
  expect(placement({ windows }, 'missing')).toBeUndefined();
  expect(placement({ windows }, 'a')).toMatchObject({ width: 'min(400px, 100% - 16px)', zIndex: 998 });
  expect(placement({ windows }, 'b')).toEqual({
    width: 'calc(100% - 16px)',
    insetInlineEnd: '8px',
    zIndex: 999,
  });
  expect(placement({ windows, active: 'd' }, 'd')).toEqual({
    width: 'min(20rem, 100% - 16px)',
    insetInlineEnd:
      'min(8px + min(400px, 100% - 16px) + 8px + min(300px, 100% - 16px) + 8px, max(8px, 100% - min(20rem, 100% - 16px) - 8px))',
    zIndex: 999,
  });
});

it('folds when the page focus lands under it', () => {
  const ref = createRef<SdWindowRef>();
  render(<Page ref={ref} />);
  act(() => ref.current?.open());
  const row = screen.getByRole('button', { name: 'Row' });
  row.getBoundingClientRect = () => new DOMRect(100, 700, 80, 20);
  win('Order').getBoundingClientRect = () => new DOMRect(0, 0, 500, 768);
  document.elementFromPoint = () => document.querySelector('.sd-window');
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(768);
  act(() => row.focus());
  expect(ref.current?.isMinimized).toBe(true);
  // The strip covers the row too, so it moves to the other edge.
  expect(win('Order')).toHaveAttribute('data-at-top', 'true');
  expect(row).toHaveFocus();
});

it('keeps the earlier name with its own keys', () => {
  const ref = createRef<SdWindowRef>();
  render(<SdModalResizable ref={ref} autoId="order" hideClose />);
  act(() => ref.current?.open());
  const panel = win('Chi tiết');
  expect(panel).toHaveAttribute('data-autoid', 'components-modal-resizable-order');
  expect(screen.queryByRole('button', { name: 'Đóng' })).toBeNull();
});
