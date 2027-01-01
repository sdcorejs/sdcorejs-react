import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef, type ComponentProps } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../core/index.js';
import { SdDesktop, SdHoverCopy, SdHref, SdMobile, SdScroll, SdTooltip, type SdScrollRef } from '../index.js';

const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
afterEach(() => void vi.useRealTimers());

describe('SdDesktop and SdMobile', () => {
  const both = (
    <>
      <SdDesktop>Máy tính</SdDesktop>
      <SdMobile>Điện thoại</SdMobile>
    </>
  );
  it('follow the device and start with the desktop version on the server', () => {
    const agent = vi.spyOn(navigator, 'userAgent', 'get');
    agent.mockReturnValue('Mozilla/5.0 (Linux; Android 15) Mobile');
    expect(render(both).container).toHaveTextContent(/^Điện thoại$/);
    expect(renderToString(both)).toBe('Máy tính');
    agent.mockReturnValue('Mozilla/5.0 (Windows NT 10.0)');
    expect(render(both).container).toHaveTextContent(/^Máy tính$/);
    agent.mockRestore();
  });
});

describe('SdScroll', () => {
  it('keeps the host attributes and returns to the first line', () => {
    const ref = createRef<SdScrollRef>();
    render(
      <SdScroll
        ref={ref}
        className="rows"
        style={{ height: 80 }}
        tabIndex={0}
        role="region"
        aria-label="Đơn hàng"
      >
        Nội dung
      </SdScroll>,
    );
    const area = screen.getByRole('region', { name: 'Đơn hàng' });
    expect(area).toHaveClass('sd-scroll', 'rows');
    area.scrollTop = 40;
    ref.current?.scrollTop();
    expect(area.scrollTop).toBe(0);
    expect(ref.current?.nativeElement).toBe(area);
  });
});

describe('SdHref', () => {
  // jsdom cannot load pages. This runs after React, whose root is inside the body.
  const stay = (event: Event) => event.preventDefault();
  beforeEach(() => {
    window.addEventListener('click', stay);
    return () => window.removeEventListener('click', stay);
  });
  const setup = (props: ComponentProps<typeof SdHref>) => {
    const { container } = render(<SdHref {...props}>Mở</SdHref>);
    return container.querySelector('a')!;
  };

  it('hands an internal address to the router in parts', () => {
    const onNavigate = vi.fn();
    const url = '/orders/7?tab=a%20b&x=1#items';
    const link = setup({ url, onNavigate });
    expect(link).toHaveAttribute('href', url);
    expect(link).not.toHaveAttribute('target');
    fireEvent.click(link);
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith({
      url,
      path: '/orders/7',
      queryParams: { tab: 'a b', x: '1' },
      fragment: 'items',
    });
    // The browser opens these in a new tab or window.
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }])
      fireEvent.click(link, init);
    expect(onNavigate).toHaveBeenCalledOnce();
  });
  it('respects a click the application has handled', () => {
    const onNavigate = vi.fn();
    fireEvent.click(setup({ url: '/orders', onNavigate, onClick: (event) => event.preventDefault() }));
    expect(onNavigate).not.toHaveBeenCalled();
  });
  it('opens an external address in a new tab without access to this page', () => {
    const onNavigate = vi.fn();
    const link = setup({ url: 'https://example.com/a', onNavigate, target: '_self' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    fireEvent.click(link);
    expect(onNavigate).not.toHaveBeenCalled();
  });
  it.each(['mailto:a@example.com', 'tel:+84900000000', '//example.com/a', '/\\example.com'])(
    'leaves %s to the browser',
    (url) => {
      const onNavigate = vi.fn();
      const link = setup({ url, onNavigate });
      expect(link).toHaveAttribute('href', url);
      fireEvent.click(link);
      expect(onNavigate).not.toHaveBeenCalled();
    },
  );
  it.each([
    '',
    null,
    undefined,
    ' ',
    'javascript:alert(1)',
    'java\tscript:alert(1)',
    'file:///etc/passwd',
    'https://bank.example@evil.example',
  ])('goes nowhere for %j', (url) => {
    window.removeEventListener('click', stay);
    const onNavigate = vi.fn();
    const link = setup({ url, onNavigate });
    expect(link).toHaveAttribute('href', '#');
    expect(fireEvent.click(link)).toBe(false);
    expect(onNavigate).not.toHaveBeenCalled();
  });
});

describe('SdHoverCopy', () => {
  const writeText = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers();
    writeText.mockReset().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    return () => Reflect.deleteProperty(navigator, 'clipboard');
  });
  const setup = (props: ComponentProps<typeof SdHoverCopy>) => {
    const row = vi.fn();
    const view = render(
      <SdCoreProvider>
        <div onClick={row}>
          <SdHoverCopy {...props} />
        </div>
      </SdCoreProvider>,
    );
    return { row, ...view };
  };
  const press = async () => {
    const button = screen.getByRole('button', { name: 'Sao chép' });
    await act(async () => void fireEvent.click(button));
    return button;
  };

  it('copies the text, says so for one second and leaves the row alone', async () => {
    const { row } = setup({ text: 'DH-1042', children: 'Đơn 1042', className: 'code' });
    const button = await press();
    expect(button.parentElement).toHaveClass('sd-hover-copy', 'code');
    expect(writeText).toHaveBeenCalledWith('DH-1042');
    expect(row).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('Đã sao chép');
    pass(999);
    expect(button).toHaveAttribute('data-copied');
    pass(1);
    expect(button).not.toHaveAttribute('data-copied');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
  it('hides the message on scroll and when the pointer leaves', async () => {
    setup({ text: 0 });
    const button = await press();
    expect(writeText).toHaveBeenCalledWith('0');
    fireEvent.scroll(button.parentElement!);
    expect(button).not.toHaveAttribute('data-copied');
    await press();
    expect(button).toHaveAttribute('data-copied');
    fireEvent.mouseLeave(button);
    expect(button).not.toHaveAttribute('data-copied');
  });
  it('makes no claim when the browser refuses', async () => {
    writeText.mockRejectedValue(new DOMException('Denied', 'NotAllowedError'));
    setup({ text: 'DH-1042' });
    expect(await press()).not.toHaveAttribute('data-copied');
  });
  it('has no button without text or when disabled', () => {
    for (const props of [{ text: '' }, { text: null }, { text: 'A', disabled: true }]) {
      const { unmount } = setup(props);
      expect(screen.queryByRole('button')).toBeNull();
      unmount();
    }
  });
});

describe('SdTooltip', () => {
  beforeEach(() => void vi.useFakeTimers());
  const bubble = () => {
    const text = document.querySelector<HTMLElement>('.sd-tooltip');
    const host = text?.closest<HTMLElement>('.ant-tooltip');
    return !host || /-hidden|-leave/.test(host.className) ? null : host;
  };
  const enter = (element: Element) => fireEvent.mouseOver(element);
  const leave = (element: Element) => fireEvent.mouseOut(element);
  const setup = (props: ComponentProps<typeof SdTooltip> = {}) => {
    const view = (next: ComponentProps<typeof SdTooltip>) => (
      <SdCoreProvider>
        <SdTooltip content="Xóa đơn hàng" {...next}>
          <button aria-describedby="own">Xóa</button>
        </SdTooltip>
        <SdTooltip content="Sửa đơn hàng">
          <button>Sửa</button>
        </SdTooltip>
      </SdCoreProvider>
    );
    const { rerender } = render(view(props));
    return {
      remove: screen.getByRole('button', { name: 'Xóa' }),
      edit: screen.getByRole('button', { name: 'Sửa' }),
      update: (next: ComponentProps<typeof SdTooltip>) => rerender(view(next)),
    };
  };
  const shown = () =>
    [...document.querySelectorAll<HTMLElement>('.ant-tooltip')]
      .filter((host) => !/-hidden|-leave/.test(host.className))
      .map((host) => host.textContent);

  it('opens after the delay and closes 300 ms after the pointer leaves', () => {
    const { remove } = setup();
    enter(remove);
    pass(99);
    expect(bubble()).toBeNull();
    pass(1);
    expect(bubble()).toHaveTextContent('Xóa đơn hàng');
    const id = bubble()!.querySelector('[role=tooltip]')!.id;
    expect(remove).toHaveAttribute('aria-describedby', `own ${id}`);
    leave(remove);
    pass(299);
    expect(bubble()).not.toBeNull();
    pass(1);
    expect(bubble()).toBeNull();
    expect(remove).toHaveAttribute('aria-describedby', 'own');
  });
  it('does not open when the pointer passes by', () => {
    const { remove } = setup({ delay: 500 });
    enter(remove);
    pass(499);
    leave(remove);
    pass(2000);
    expect(bubble()).toBeNull();
  });
  it('stays while the pointer reads the bubble', () => {
    const { remove } = setup();
    enter(remove);
    pass(100);
    leave(remove);
    pass(200);
    const text = document.querySelector('.sd-tooltip')!;
    enter(text);
    pass(5000);
    expect(bubble()).not.toBeNull();
    leave(text);
    pass(199);
    expect(bubble()).not.toBeNull();
    pass(1);
    expect(bubble()).toBeNull();
  });
  it('opens at once on focus and stays until the focus and the pointer are gone', () => {
    const { remove } = setup();
    act(() => remove.focus());
    expect(bubble()).not.toBeNull();
    enter(remove);
    leave(remove);
    pass(1000);
    expect(bubble()).not.toBeNull();
    enter(remove);
    act(() => remove.blur());
    expect(bubble()).not.toBeNull();
    leave(remove);
    pass(300);
    expect(bubble()).toBeNull();
  });
  it('closes with Escape before anything behind it', () => {
    const { remove } = setup();
    const page = vi.fn();
    document.body.addEventListener('keydown', page);
    act(() => remove.focus());
    fireEvent.keyDown(remove, { key: 'a' });
    expect(page).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(remove, { key: 'Escape' });
    expect(bubble()).toBeNull();
    expect(page).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(remove, { key: 'Escape' });
    expect(page).toHaveBeenCalledTimes(2);
    document.body.removeEventListener('keydown', page);
  });
  it('does not keep a panel open that the user works in, when the bubble belongs to something behind it', () => {
    const page = vi.fn();
    render(
      <SdCoreProvider>
        <SdTooltip content="Kho hàng">
          <button>Kho</button>
        </SdTooltip>
        <div role="dialog" aria-label="Đơn hàng">
          <SdTooltip content="Xóa đơn hàng">
            <button>Xóa</button>
          </SdTooltip>
        </div>
      </SdCoreProvider>,
    );
    const inside = screen.getByRole('button', { name: 'Xóa' });
    screen.getByRole('dialog').addEventListener('keydown', page);
    // The bubble of the control in the panel closes alone.
    act(() => inside.focus());
    expect(shown()).toEqual(['Xóa đơn hàng']);
    fireEvent.keyDown(inside, { key: 'Escape' });
    expect(shown()).toEqual([]);
    expect(page).not.toHaveBeenCalled();
    enter(screen.getByRole('button', { name: 'Kho' }));
    pass(100);
    expect(shown()).toEqual(['Kho hàng']);
    fireEvent.keyDown(inside, { key: 'Escape' });
    expect(shown()).toEqual([]);
    expect(page).toHaveBeenCalledTimes(1);
  });
  it('shows one bubble at a time', () => {
    const { remove, edit } = setup();
    act(() => remove.focus());
    expect(shown()).toEqual(['Xóa đơn hàng']);
    enter(edit);
    expect(shown()).toEqual([]);
    pass(100);
    expect(shown()).toEqual(['Sửa đơn hàng']);
  });
  it('follows content that goes away or arrives late', () => {
    const { remove, update } = setup({ content: '' });
    act(() => remove.focus());
    expect(bubble()).toBeNull();
    update({ content: <b>Đã khóa</b> });
    expect(bubble()).toHaveTextContent('Đã khóa');
    update({ content: null });
    expect(bubble()).toBeNull();
    update({ content: 'Lại có' });
    expect(bubble()).toBeNull();
  });
});
