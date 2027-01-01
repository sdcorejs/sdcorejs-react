// Cases adapted from SDCoreJS Angular v19 at f10b97102 (components/button: link), MIT.
import '@testing-library/jest-dom/vitest';
import type { ReactNode } from 'react';
import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider, SdNavigationProvider } from '../../../core/index.js';
import { SdCard } from '../../card/index.js';
import { SdButton, SdButtonItem, type SdButtonProps } from '../index.js';

const navigate = vi.fn();
const opened = () => navigate.mock.calls.map(([url]) => url as string);
const routed = (children: ReactNode, createHref?: (url: string) => string) => (
  <SdCoreProvider configuration={{ language: 'en' }}>
    <SdNavigationProvider url="/" onNavigate={navigate} createHref={createHref}>
      {children}
    </SdNavigationProvider>
  </SdCoreProvider>
);
/** A click, and whether the browser may still follow the link. */
function click(element: HTMLElement, init: MouseEventInit = {}) {
  const event = createEvent.click(element, { button: 0, ...init });
  fireEvent(element, event);
  return !event.defaultPrevented;
}
let now = 0;
beforeEach(() => {
  navigate.mockClear();
  // Every click comes long after the one before.
  vi.spyOn(performance, 'now').mockImplementation(() => (now += 1000));
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('SdButton with a link', () => {
  it.each(['fill', 'light', 'outline', 'text'] as const)(
    'is one %s link with the whole address and the hooks of a button',
    (type) => {
      const { container } = render(
        routed(
          <SdButton
            title="Update"
            type={type}
            color="primary"
            size="sm"
            autoId="update"
            htmlType="submit"
            link={['/customer', 'a/b', 'update']}
            queryParams={{ from: 'detail', tag: ['x', 'y'], none: null }}
          />,
        ),
      );
      const link = screen.getByRole('link', { name: 'Update' });
      expect(link).toHaveProperty('tagName', 'A');
      expect(link).toHaveAttribute('href', '/customer/a%2Fb/update?from=detail&tag=x&tag=y');
      expect(link).toHaveClass('sd-button__trigger');
      expect(link).toHaveAttribute('data-type', type);
      expect(link).toHaveAttribute('data-color', 'primary');
      expect(link).toHaveAttribute('data-size', 'sm');
      expect(link).toHaveAttribute('data-autoid', 'components-button-update');
      expect(link).not.toHaveAttribute('type');
      expect(link).toHaveAttribute('aria-disabled', 'false');
      expect(link.tabIndex).toBe(0);
      expect(container.querySelectorAll('button, a')).toHaveLength(1);
    },
  );

  it('opens the screen with the router on a plain click only, after the click of the application', () => {
    const order: string[] = [];
    navigate.mockImplementation((url) => order.push(url));
    const onClick = vi.fn(() => void order.push('click'));
    render(
      routed(
        <SdButton title="Open" link="/order?page=2#lines" onClick={onClick} />,
        (url) => '/portal' + url,
      ),
    );
    const link = screen.getByRole('link', { name: 'Open' });
    expect(link).toHaveAttribute('href', '/portal/order?page=2#lines');
    expect(click(link)).toBe(false);
    expect(order).toEqual(['click', '/order?page=2#lines']);
    // A new tab or window is left to the browser.
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }])
      expect(click(link, init)).toBe(true);
    expect(navigate).toHaveBeenCalledOnce();
    expect(onClick).toHaveBeenCalledTimes(4);
  });

  it('opens it once for a double click, and not at all when the application keeps the click', () => {
    const { rerender } = render(routed(<SdButton title="Open" link="/order" />));
    const link = screen.getByRole('link', { name: 'Open' });
    vi.mocked(performance.now).mockReturnValue(now + 5000);
    expect([click(link), click(link)]).toEqual([false, false]);
    expect(navigate).toHaveBeenCalledOnce();
    vi.mocked(performance.now).mockReturnValue(now + 9000);
    rerender(routed(<SdButton title="Open" link="/order" onClick={(event) => event.preventDefault()} />));
    expect(click(link)).toBe(false);
    expect(navigate).toHaveBeenCalledOnce();
  });

  it('leaves another tab and an application without a router to the browser', () => {
    const { rerender } = render(routed(<SdButton title="Open" link="/report" target="_blank" />));
    const link = screen.getByRole('link', { name: 'Open' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(click(link)).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
    rerender(<SdButton title="Open" link="/report" />);
    expect(click(screen.getByRole('link', { name: 'Open' }))).toBe(true);
    // Nothing of the address reads the browser, so the server renders the link too.
    expect(renderToString(<SdButton title="Open" link="/report" />)).toContain('href="/report"');
  });

  it.each([
    ['disabled', { disabled: true }, -1],
    ['loading', { loading: true }, 0],
  ] as [string, SdButtonProps, number][])('has no address while %s, and says so', (_, props, tabIndex) => {
    const onClick = vi.fn();
    render(routed(<SdButton title="Open" link="/order" onClick={onClick} {...props} />));
    const link = screen.getByRole('link', { name: 'Open' });
    expect(link).toHaveProperty('tagName', 'A');
    expect(link).not.toHaveAttribute('href');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link.tabIndex).toBe(tabIndex);
    click(link);
    expect(onClick).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('stays unavailable while it still loads after it was enabled', () => {
    const { rerender } = render(<SdButton title="Open" link="/order" disabled loading />);
    const link = screen.getByRole('link', { name: 'Open' });
    rerender(<SdButton title="Open" link="/order" loading />);
    expect(link).toHaveAttribute('aria-disabled', 'true');
    rerender(<SdButton title="Open" link="/order" />);
    expect(link).toHaveAttribute('aria-disabled', 'false');
    expect(link).toHaveAttribute('href', '/order');
  });

  it('is a button again without a link', () => {
    const { rerender } = render(<SdButton title="Open" link={null} />);
    expect(screen.getByRole('button', { name: 'Open' })).toHaveAttribute('type', 'button');
    rerender(<SdButton title="Open" link="/order" />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('keeps its menu in an arrow of its own', async () => {
    const user = userEvent.setup();
    render(
      routed(
        <SdButton title="Create" link="/order/create">
          <SdButtonItem>From a file</SdButtonItem>
        </SdButton>,
      ),
    );
    expect(screen.getByRole('link', { name: 'Create' })).not.toHaveAttribute('aria-haspopup');
    await user.click(screen.getByRole('button', { name: /Create/ }));
    expect(screen.getByRole('menuitem', { name: 'From a file' })).toHaveFocus();
    expect(navigate).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    click(screen.getByRole('link', { name: 'Create' }));
    expect(opened()).toEqual(['/order/create']);
  });
});

describe('SdButtonItem with a link', () => {
  const menu = (
    <SdButton title="More">
      <SdButtonItem link="/import" queryParams={{ kind: 'price' }} autoId="import">
        Import
      </SdButtonItem>
      <SdButtonItem link="/secret" disabled>
        Secret
      </SdButtonItem>
      <SdButtonItem link="/never" checked>
        Option
      </SdButtonItem>
      <SdButtonItem link="/export" target="_blank">
        Export
      </SdButtonItem>
    </SdButton>
  );

  it('is a link in the menu, for the mouse and for the keyboard', async () => {
    const user = userEvent.setup();
    render(routed(menu));
    const button = screen.getByRole('button', { name: 'More' });
    await user.click(button);
    const item = screen.getByRole('menuitem', { name: 'Import' });
    expect(item).toHaveProperty('tagName', 'A');
    expect(item).toHaveAttribute('href', '/import?kind=price');
    expect(item).toHaveAttribute('data-autoid', 'import');
    expect(item).toHaveFocus();
    expect(screen.getByRole('menuitem', { name: 'Secret' })).not.toHaveAttribute('href');
    expect(screen.getByRole('menuitemcheckbox', { name: 'Option' })).toHaveProperty('tagName', 'BUTTON');
    // The disabled link is left out.
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitemcheckbox', { name: 'Option' })).toHaveFocus();
    await user.keyboard('{Home} ');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(opened()).toEqual(['/import?kind=price']);
    expect(button).toHaveFocus();
    await user.keyboard('{Enter}');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Secret' }));
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(navigate).toHaveBeenCalledOnce();
  });

  it('leaves a new tab to the browser', async () => {
    const user = userEvent.setup();
    render(routed(menu));
    await user.click(screen.getByRole('button', { name: 'More' }));
    expect(click(screen.getByRole('menuitem', { name: 'Import' }), { ctrlKey: true })).toBe(true);
    await user.click(screen.getByRole('button', { name: 'More' }));
    expect(click(screen.getByRole('menuitem', { name: 'Export' }))).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });
});

it('opens a card with a link and a target where the target says', () => {
  render(
    routed(
      <SdCard behavior="link" link="/report" target="_blank" aria-label="Report">
        Report
      </SdCard>,
    ),
  );
  const link = screen.getByRole('link', { name: 'Report' });
  expect(link).toHaveAttribute('target', '_blank');
  expect(click(link)).toBe(true);
  expect(navigate).not.toHaveBeenCalled();
});
