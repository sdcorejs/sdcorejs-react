import '@testing-library/jest-dom/vitest';
import { createRef } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { SdServicesProvider } from '../../../services/index.js';
import { SdSplitter, SdSplitterPanel, type SdSplitterProps, type SdSplitterRef } from '../index.js';

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1000, 400));
});

const panel = (text: string) => screen.getByText(text);
function Layout(props: SdSplitterProps) {
  return (
    <SdSplitter {...props}>
      <SdSplitterPanel panelId="list" aria-label="List" size={200} unit="px" minSize={100} collapsible>
        List body
      </SdSplitterPanel>
      <SdSplitterPanel panelId="detail">Detail body</SdSplitterPanel>
    </SdSplitter>
  );
}

it('resizes and folds with the keyboard', async () => {
  const user = userEvent.setup();
  const end = vi.fn();
  const folded = vi.fn();
  const layout = vi.fn();
  render(<Layout onResizeEnd={end} onCollapsedChange={folded} onLayoutChange={layout} keyboardStep={40} />);
  const handle = screen.getByRole('separator', { name: 'List' });
  expect(handle).toHaveAttribute('aria-orientation', 'vertical');
  expect(handle).toHaveAttribute('aria-valuenow', '200');
  await user.tab();
  expect(handle).toHaveFocus();
  await user.keyboard('{ArrowRight}');
  expect(handle).toHaveAttribute('aria-valuenow', '240');
  expect(end).toHaveBeenCalledTimes(1);
  expect(end.mock.calls[0]?.[0].panels[0]).toEqual({ id: 'list', size: 240, unit: 'px', collapsed: false });
  await user.keyboard('{Enter}');
  expect(folded.mock.calls).toEqual([[{ panelId: 'list', collapsed: true }]]);
  expect(panel('List body')).toHaveAttribute('inert');
  expect(handle).toHaveAttribute('aria-valuenow', '0');
  await user.dblClick(handle);
  expect(folded).toHaveBeenLastCalledWith({ panelId: 'list', collapsed: false });
  expect(handle).toHaveAttribute('aria-valuenow', '240');
  expect(end).toHaveBeenCalledTimes(1);
  expect(layout).toHaveBeenCalledTimes(3);
});

it('reports a drag once, when it ends', () => {
  const end = vi.fn();
  const layout = vi.fn();
  render(<Layout onResizeEnd={end} onLayoutChange={layout} />);
  const handle = screen.getByRole('separator');
  fireEvent.pointerDown(handle, { pointerId: 1, button: 0, clientX: 200 });
  fireEvent.pointerMove(handle, { pointerId: 1, clientX: 230 });
  fireEvent.pointerMove(handle, { pointerId: 1, clientX: 260 });
  fireEvent.pointerMove(handle, { pointerId: 2, clientX: 900 });
  expect(panel('List body').style.flex).toBe('0 0 260px');
  expect(layout).not.toHaveBeenCalled();
  fireEvent.pointerUp(handle, { pointerId: 1 });
  // A click without movement changes nothing.
  fireEvent.pointerDown(handle, { pointerId: 1, button: 0, clientX: 260 });
  fireEvent.pointerUp(handle, { pointerId: 1 });
  fireEvent.pointerMove(handle, { pointerId: 1, clientX: 400 });
  expect(panel('List body').style.flex).toBe('0 0 260px');
  expect([end.mock.calls.length, layout.mock.calls.length]).toEqual([1, 1]);
});

it('follows pixels and mirrors the drag in right-to-left pages', () => {
  render(
    <div style={{ direction: 'rtl' }}>
      <Layout />
    </div>,
  );
  const handle = screen.getByRole('separator');
  fireEvent.pointerDown(handle, { pointerId: 1, button: 0, clientX: 800 });
  fireEvent.pointerMove(handle, { pointerId: 1, clientX: 770 });
  expect(panel('List body').style.flex).toBe('0 0 230px');
});

it('drives the layout through the ref', () => {
  const ref = createRef<SdSplitterRef>();
  render(<Layout ref={ref} />);
  act(() => ref.current?.resizePanel('list', 20));
  expect(ref.current?.getLayout().panels[0]?.size).toBe(100);
  act(() => ref.current?.collapse(0));
  expect(ref.current?.getLayout().panels[0]?.collapsed).toBe(true);
  act(() => ref.current?.resetLayout());
  expect(ref.current?.getLayout()).toEqual({
    v: 1,
    panels: [
      { id: 'list', size: 200, unit: 'px', collapsed: false },
      { id: 'detail', size: 1, unit: 'flex', collapsed: false },
    ],
  });
  expect(() => ref.current?.toggle('missing')).toThrow('missing');
});

it('reports the size a folded panel opens with, and only real changes', () => {
  const ref = createRef<SdSplitterRef>();
  const [layout, folded] = [vi.fn(), vi.fn()];
  render(<Layout ref={ref} onLayoutChange={layout} onCollapsedChange={folded} />);
  const list = () => ref.current?.getLayout().panels[0];
  act(() => ref.current?.collapse('list'));
  expect(list()).toMatchObject({ size: 200, collapsed: true });
  act(() => ref.current?.collapse('list'));
  act(() => ref.current?.setLayout(ref.current.getLayout()));
  expect([layout, folded].map((run) => run.mock.calls.length)).toEqual([1, 1]);
  // An older stored layout can hold zero for a folded panel.
  act(() => ref.current?.setLayout({ v: 1, panels: [{ id: 'list', size: 0, unit: 'px', collapsed: true }] }));
  expect(list()).toMatchObject({ size: 200, collapsed: true });
  expect(layout).toHaveBeenCalledTimes(1);
  act(() => ref.current?.expand('list'));
  expect(list()).toMatchObject({ size: 200, collapsed: false });
  const handle = screen.getByRole('separator');
  fireEvent.pointerDown(handle, { pointerId: 1, button: 0, clientX: 200 });
  fireEvent.pointerMove(handle, { pointerId: 1, clientX: 20 });
  fireEvent.pointerUp(handle, { pointerId: 1 });
  expect(list()).toMatchObject({ size: 200, collapsed: true });
});

it('locks handles and leaves a controlled fold to the owner', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  const view = (disabled: boolean) => (
    <SdSplitter disabled={disabled}>
      <SdSplitterPanel collapsible collapsed onCollapsedChange={change} size={200} unit="px">
        A
      </SdSplitterPanel>
      <SdSplitterPanel>B</SdSplitterPanel>
    </SdSplitter>
  );
  const { rerender } = render(view(true));
  const handle = screen.getByRole('separator');
  expect(handle).toHaveAttribute('aria-disabled', 'true');
  expect(handle).toHaveAttribute('tabindex', '-1');
  fireEvent.keyDown(handle, { key: 'Enter' });
  expect(change).not.toHaveBeenCalled();
  rerender(view(false));
  handle.focus();
  await user.keyboard('{Enter}');
  expect(change.mock.calls).toEqual([[false]]);
  expect(panel('A')).toHaveAttribute('data-collapsed', 'true');
});

it('stores the layout in the service scope', async () => {
  const user = userEvent.setup();
  const view = (key?: string) => (
    <SdServicesProvider>
      <Layout storageKey={key} />
    </SdServicesProvider>
  );
  const first = render(view('orders'));
  screen.getByRole('separator').focus();
  await user.keyboard('{ArrowRight}');
  first.unmount();
  const second = render(view('orders'));
  expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', '210');
  second.rerender(view('other'));
  expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', '200');
  second.unmount();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => render(<Layout storageKey="orders" />)).toThrow('SdServicesProvider');
});
