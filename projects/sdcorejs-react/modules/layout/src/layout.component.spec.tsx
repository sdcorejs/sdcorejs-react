import '@testing-library/jest-dom/vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import { StrictMode, useEffect, useState, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { SdCoreProvider, SdNavigationProvider } from '../../../core/index.js';
import { SdServicesProvider } from '../../../services/index.js';
import { SdPermissionProvider } from '../../permission/index.js';
import {
  SdForbiddenPage,
  SdHomePage,
  SdLayout,
  SdLayoutProvider,
  SdLayoutService,
  SdNotFoundPage,
  useSdLayout,
  type ISdLayoutConfiguration,
  type ISdSidebarConfiguration,
  type SdLayoutMenu,
} from '../index.js';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  setWidth(1400);
});
function setWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  act(() => void window.dispatchEvent(new Event('resize')));
}

const menus: SdLayoutMenu[] = [
  { id: 'home', title: 'Home', icon: 'house', path: '/home', permission: true },
  {
    id: 'stock',
    title: 'Stock',
    icon: 'package',
    children: [
      { id: 'items', title: 'Items', path: '/stock/items', permission: true },
      {
        id: 'reports',
        title: 'Reports',
        children: [{ id: 'monthly', title: 'Báo cáo tháng', path: '/stock/monthly', permission: true }],
      },
      { id: 'secret', title: 'Secret', path: '/stock/secret', permission: 'STOCK_SECRET' },
    ],
  },
  {
    id: 'sale',
    title: 'Sale',
    icon: 'receipt',
    children: [
      { id: 'orders', title: 'Orders', path: '/sale/orders', permission: true, badge: { value: 3 } },
      { id: 'soon', title: 'Returns', path: '/sale/returns', permission: true, comingSoon: true },
      { id: 'site', title: 'Web shop', path: 'https://shop.example.com', permission: true },
    ],
  },
];

const signout = vi.fn();
const user = { fullName: 'Trần Lan', email: 'lan@example.com' };
interface Options {
  configuration?: Partial<ISdLayoutConfiguration>;
  url?: string;
  menus?: readonly SdLayoutMenu[];
  page?: ReactNode;
  wrap?: (view: ReactNode) => ReactNode;
}
const visits: [string, unknown][] = [];
function App({ configuration, url: first = '/home', menus: own = menus, page = 'The page', wrap }: Options) {
  const [url, setUrl] = useState(first);
  const [settings] = useState<ISdLayoutConfiguration>(() => ({
    sidebar: { version: 3 },
    userInfo: user,
    signout,
    ...configuration,
  }));
  const view = (
    <SdLayoutProvider configuration={settings}>
      <SdLayout menus={own}>{page}</SdLayout>
    </SdLayoutProvider>
  );
  return (
    <SdCoreProvider configuration={{ language: 'en' }}>
      <ConfigProvider theme={{ token: { motion: false } }}>
        <SdServicesProvider>
          <SdNavigationProvider
            url={url}
            onNavigate={(next, options) => {
              visits.push([next, options]);
              setUrl(next);
            }}
          >
            {wrap ? wrap(view) : view}
          </SdNavigationProvider>
        </SdServicesProvider>
      </ConfigProvider>
    </SdCoreProvider>
  );
}
const show = (sidebar: ISdSidebarConfiguration, options: Options = {}) => {
  visits.length = 0;
  return render(<App {...options} configuration={{ sidebar, ...options.configuration }} />);
};
const link = (name: string | RegExp) => screen.getByRole('link', { name });
const button = (name: string | RegExp) => screen.getByRole('button', { name });

it('shows nothing until the user is known, then the menu that the user may see', async () => {
  const { container } = show(
    { version: 3 },
    {
      configuration: { userInfo: async () => user },
      wrap: (view) => (
        <SdPermissionProvider configuration={{ loadPermissions: async () => ['STOCK_SECRET'] }}>
          {view}
        </SdPermissionProvider>
      ),
    },
  );
  expect(container.querySelector('.sd-layout')).toBeNull();
  expect(await screen.findByText('The page')).toBeVisible();
  expect(link('Items')).toHaveAttribute('href', '/stock/items');
});

it('leaves out entries without permission and keeps the page when the window changes', () => {
  const mounted = vi.fn();
  function Page() {
    useEffect(mounted, []);
    const { userInfo, homeUrl } = useSdLayout();
    return userInfo?.fullName + ' at ' + homeUrl;
  }
  const { container } = show({ version: 3 }, { page: <Page />, configuration: { homeUrl: '/start' } });
  expect(screen.queryByText('Secret')).toBeNull();
  expect(screen.getByRole('main')).toHaveTextContent('Trần Lan at /start');
  setWidth(700);
  expect(container.querySelector('.sd-layout')).toHaveAttribute('data-phone', 'true');
  expect(button('Open menu')).toBeVisible();
  setWidth(1400);
  expect(link('Items')).toBeVisible();
  expect(mounted).toHaveBeenCalledTimes(1);
});

it('marks the open page and goes to another with the router', () => {
  show({ version: 4 }, { url: '/stock/items/42?tab=a' });
  expect(link('Items')).toHaveAttribute('aria-current', 'page');
  fireEvent.click(link(/^Orders/));
  expect(visits).toEqual([['/sale/orders', { state: { switchTab: true } }]]);
  expect(screen.getAllByRole('link', { name: /^Orders/ })[0]).toHaveAttribute('aria-current', 'page');
  // A click for a new tab belongs to the browser. jsdom cannot follow it.
  const more = vi.fn((event: Event) => event.preventDefault());
  document.addEventListener('click', more, { once: true });
  fireEvent.click(link('Home'), { ctrlKey: true });
  expect(more.mock.calls[0]![0].defaultPrevented).toBe(true);
  expect(visits).toHaveLength(1);
  expect(link('Web shop')).toHaveAttribute('target', '_blank');
  expect(link(/^Returns/)).toHaveAttribute('aria-disabled', 'true');
  expect(link(/^Returns/)).not.toHaveAttribute('href');
});

it('version 3 pins pages, remembers recent ones and searches', () => {
  const { container, unmount } = show({ version: 3, defaultTitle: 'Store' });
  expect(screen.getByRole('complementary', { name: 'Store' })).toBeVisible();
  fireEvent.click(button('Pin Items'));
  expect(screen.getByRole('heading', { name: 'Pinned' })).toBeVisible();
  fireEvent.click(link('Orders'));
  expect(screen.getByRole('heading', { name: 'Recent' })).toBeVisible();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'thang' } });
  expect(screen.queryByRole('heading', { name: 'Pinned' })).toBeNull();
  expect(link('Báo cáo tháng')).toBeVisible();
  expect(container.querySelector('.sd-layout-match')).toHaveTextContent('tháng');
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'nothing' } });
  expect(screen.getByText(/nothing/)).toHaveAttribute('role', 'status');
  unmount();
  show({ version: 3 });
  expect(screen.getByRole('heading', { name: 'Pinned' })).toBeVisible();
  expect(screen.getAllByRole('link', { name: 'Items' })).toHaveLength(2);
});

it('version 3 folds to icons, keeps that, and opens again at a group', async () => {
  const first = show({ version: 3 });
  fireEvent.click(button('Stock'));
  expect(screen.queryByRole('link', { name: 'Items' })).toBeNull();
  fireEvent.click(button('Collapse sidebar'));
  expect(button('Expand sidebar')).toHaveAttribute('aria-expanded', 'false');
  first.unmount();
  show({ version: 3 });
  expect(link('Home')).toHaveAttribute('aria-current', 'page');
  fireEvent.click(button('Stock'));
  expect(link('Items')).toBeVisible();
  await waitFor(() => expect(button('Stock')).toHaveFocus());
});

it('version 3 on a phone opens a drawer that closes with the page', async () => {
  setWidth(500);
  show({ version: 3 });
  fireEvent.click(button('Open menu'));
  const drawer = await screen.findByRole('dialog', { name: 'Back Office' });
  expect(within(drawer).getByText('Trần Lan')).toBeVisible();
  fireEvent.click(within(drawer).getByRole('link', { name: 'Items' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(visits.at(-1)?.[0]).toBe('/stock/items');
  // The page that is open already closes it too.
  fireEvent.click(button('Open menu'));
  const again = await screen.findByRole('dialog');
  fireEvent.click(within(again).getAllByRole('link', { name: 'Items' })[0]!);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('version 2 opens a group beside the rail', async () => {
  show({ version: 2 });
  expect(link('Home')).toHaveAttribute('aria-current', 'page');
  fireEvent.click(button('Stock'), { detail: 0 });
  const panel = screen.getByRole('region', { name: 'Stock' });
  await waitFor(() => expect(within(panel).getByRole('textbox')).toHaveFocus());
  expect(within(panel).getByRole('link', { name: 'Items' })).toBeVisible();
  fireEvent.keyDown(panel, { key: 'Escape' });
  expect(screen.queryByRole('region')).toBeNull();
  await waitFor(() => expect(button('Stock')).toHaveFocus());
  fireEvent.click(button('Stock'), { detail: 1 });
  fireEvent.click(link('Items'));
  expect(screen.queryByRole('region')).toBeNull();
  expect(button('Stock')).toHaveAttribute('data-active', 'true');
});

it('version 2 with hover-lock previews a group and a click keeps it', () => {
  const { container } = show({ version: 2, interaction: 'hover-lock' });
  fireEvent.mouseEnter(button('Stock'));
  expect(screen.getByRole('region', { name: 'Stock' })).toBeVisible();
  fireEvent.mouseEnter(button('Sale'));
  expect(screen.getByRole('region', { name: 'Sale' })).toBeVisible();
  fireEvent.mouseLeave(screen.getByRole('region'));
  expect(screen.queryByRole('region')).toBeNull();
  fireEvent.mouseEnter(button('Stock'));
  fireEvent.click(button('Stock'), { detail: 1 });
  fireEvent.mouseLeave(screen.getByRole('region'));
  fireEvent.mouseEnter(button('Sale'));
  expect(screen.getByRole('region', { name: 'Stock' })).toBeVisible();
  fireEvent.click(container.querySelector('.sd-layout-v2__backdrop')!);
  expect(screen.queryByRole('region')).toBeNull();
});

it('version 2 on a phone has a bar after the page and a sheet for each group', async () => {
  setWidth(500);
  const { container } = show({ version: 2, primaryMenuIds: ['stock'] });
  const bar = screen.getByRole('navigation', { name: 'Primary navigation' });
  expect(screen.getByRole('main').compareDocumentPosition(bar)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect([...bar.children].map((item) => item.textContent)).toEqual(['Stock', 'Home', 'Sale']);
  fireEvent.click(within(bar).getByRole('button', { name: 'Stock' }));
  const sheet = await screen.findByRole('dialog', { name: 'Stock' });
  fireEvent.click(within(sheet).getByRole('link', { name: 'Items' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(container.querySelector('.sd-layout__end')).toContainElement(bar);
});

it('version 1 follows the page with its module, and unlocks to a rail', () => {
  const { container } = show({ version: 1 }, { url: '/stock/items' });
  expect(button('Stock')).toHaveAttribute('aria-pressed', 'true');
  expect(link('Items')).toHaveAttribute('aria-current', 'page');
  expect(screen.queryByRole('button', { name: /^Pin/ })).toBeNull();
  // The groups below a module start closed.
  expect(screen.queryByRole('link', { name: 'Báo cáo tháng' })).toBeNull();
  fireEvent.click(button('Reports'));
  expect(link('Báo cáo tháng')).toBeVisible();
  fireEvent.click(button('Sale'));
  expect(link('Orders')).toBeVisible();
  fireEvent.click(button('Toggle sidebar'));
  expect(screen.queryByRole('link', { name: 'Orders' })).toBeNull();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    fireEvent.click(button('Stock'));
    expect(link('Items')).toBeVisible();
    fireEvent.mouseLeave(container.querySelector('.sd-layout-v1')!);
    act(() => void vi.runAllTimers());
    expect(screen.queryByRole('link', { name: 'Items' })).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});

it('version 1 starts at the first module, or at the pins, and keeps the choice under the name of Angular', () => {
  const module = () =>
    screen.getAllByRole('button', { pressed: true }).map((node) => node.getAttribute('aria-label'));
  const kept = () =>
    new SdLayoutService({ sidebar: { version: 1 }, userInfo: user, signout }).storage.lastGroup;
  const options = { menus: menus.slice(1), url: '/elsewhere' };
  const first = show({ version: 1 }, options);
  expect(module()).toEqual(['Stock']);
  expect(kept()).toBe('stock');
  fireEvent.click(button('Sale'));
  expect(kept()).toBe('sale');
  first.unmount();
  const second = show({ version: 1, pin: { enabled: true } }, options);
  expect(module()).toEqual(['Sale']);
  fireEvent.click(button('Pin Orders'));
  fireEvent.click(button('Pinned'));
  expect(kept()).toBe('pinned-menu-group');
  second.unmount();
  // Without the list of pins, its place goes to the first module again.
  show({ version: 1 }, options);
  expect(module()).toEqual(['Stock']);
});

it('opens a page that is "coming soon" in the versions that do not say so', () => {
  const view = show({ version: 3 });
  expect(link('Returns')).toHaveAttribute('href', '/sale/returns');
  view.unmount();
  show({ version: 4 });
  expect(screen.getByRole('link', { name: /Returns/ })).toHaveAttribute('aria-disabled', 'true');
});

it('version 1 has a list of pins when asked, and a search in a long module', () => {
  const long: SdLayoutMenu[] = [
    {
      id: 'all',
      title: 'All',
      children: Array.from({ length: 12 }, (_, index) => ({
        id: 'p' + index,
        title: 'Page ' + index,
        path: '/p/' + index,
        permission: true,
      })),
    },
  ];
  show({ version: 1, pin: { enabled: true }, brandColor: '#a00' }, { menus: long, url: '/p/3' });
  fireEvent.click(button('Pin Page 3'));
  fireEvent.click(button('Pinned'));
  expect(screen.getAllByRole('link', { name: /^Page/ })).toHaveLength(1);
  fireEvent.click(button('All'));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'page 11' } });
  expect(screen.getAllByRole('link', { name: /^Page/ })).toHaveLength(1);
});

it('version 1 on a phone shows every level in the card of its module', async () => {
  setWidth(500);
  show({ version: 1 }, { url: '/stock/items' });
  expect(screen.getByRole('banner')).toHaveTextContent('Stock');
  fireEvent.click(button('Open menu'));
  const drawer = await screen.findByRole('dialog', { name: 'Stock' });
  expect(within(drawer).getByRole('button', { name: 'Stock' })).toHaveAttribute('aria-expanded', 'true');
  fireEvent.click(within(drawer).getByRole('button', { name: 'Reports' }));
  fireEvent.click(within(drawer).getByRole('link', { name: 'Báo cáo tháng' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(visits.at(-1)?.[0]).toBe('/stock/monthly');
});

it('version 4 searches from everywhere and opens a result with the keyboard', () => {
  show({ version: 4 });
  const input = screen.getByRole('combobox');
  fireEvent.keyDown(document.body, { key: 'k', code: 'KeyK', ctrlKey: true });
  expect(input).toHaveFocus();
  fireEvent.change(input, { target: { value: 's' } });
  const options = screen.getAllByRole('option');
  // What is coming soon is not among them.
  expect(options.map((option) => option.dataset.menuKey)).toEqual(['id:items', 'id:orders', 'id:site']);
  expect(options[0]).toHaveTextContent('ItemsStock');
  expect(input).toHaveAttribute('aria-activedescendant', options[0]!.id);
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  fireEvent.keyDown(input, { key: 'ArrowUp' });
  fireEvent.keyDown(input, { key: 'ArrowUp' });
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  expect(options[1]).toHaveAttribute('aria-selected', 'true');
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(visits.at(-1)?.[0]).toBe('/sale/orders');
  fireEvent.keyDown(input, { key: 'Escape' });
  expect(input).toHaveValue('');
  expect(screen.queryByRole('option')).toBeNull();
});

it('version 4 has sections, marks, pins and a part at the bottom', () => {
  const own: SdLayoutMenu[] = [
    {
      id: 'a',
      title: 'Alpha',
      path: '/a',
      permission: true,
      section: 'Work',
      badge: { value: 5, color: 'error' },
    },
    {
      id: 'b',
      title: 'Beta',
      path: '/b',
      permission: true,
      section: 'Work',
      status: { label: 'Live', tone: 'success', live: true },
    },
    {
      id: 'set',
      title: 'Settings',
      placement: 'bottom',
      defaultCollapsed: true,
      children: [{ id: 'c', title: 'Colors', path: '/c', permission: true }],
    },
  ];
  const { container } = show({ version: 4 }, { menus: own, url: '/a' });
  const work = screen.getByRole('group', { name: 'Work' });
  expect(within(work).getAllByRole('link')).toHaveLength(2);
  expect(within(work).getByRole('img', { name: /5/ })).toHaveTextContent('5');
  expect(within(work).getByText('Live')).toBeVisible();
  const bottom = container.querySelector<HTMLElement>('.sd-layout-v4__bottom')!;
  expect(within(bottom).getByRole('button', { name: 'Settings' })).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(button('Pin Alpha'));
  expect(screen.getByRole('group', { name: 'Pinned' })).toHaveTextContent('Alpha · Work');
});

it('version 4 folds to a rail with the entries of a group beside it', async () => {
  show({ version: 4 }, { url: '/sale/orders' });
  const toggle = button('Collapse sidebar');
  toggle.focus();
  fireEvent.click(toggle);
  expect(button('Expand sidebar')).toHaveFocus();
  fireEvent.click(button('Stock'));
  const flyout = screen.getByRole('dialog', { name: 'Stock' });
  expect(within(flyout).getByText('Reports')).toBeVisible();
  fireEvent.click(within(flyout).getByRole('link', { name: 'Items' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(visits.at(-1)?.[0]).toBe('/stock/items');
  // The link had no focus here. With the focus in the panel, its button takes it.
  fireEvent.click(button('Stock'));
  const items = within(screen.getByRole('dialog')).getByRole('link', { name: 'Items' });
  items.focus();
  fireEvent.click(items);
  await waitFor(() => expect(button('Stock')).toHaveFocus());
  // One Escape closes the panel, also while the pointer shows the name of another entry.
  fireEvent.click(button('Stock'));
  within(screen.getByRole('dialog')).getByRole('link', { name: 'Items' }).focus();
  fireEvent.mouseOver(button('Search menu'));
  const bubbles = () => [...document.querySelectorAll('.sd-tooltip')].map((bubble) => bubble.textContent);
  await waitFor(() => expect(bubbles()).toContain('Search menu'));
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(button('Stock')).toHaveFocus();
  fireEvent.click(button('Search menu'));
  await waitFor(() => expect(screen.getByRole('combobox')).toHaveFocus());
});

it('version 4 can open the sidebar for a group instead', async () => {
  show({ version: 4, defaultCollapsed: true, collapsedGroup: 'expand' });
  fireEvent.click(button('Stock'));
  expect(link('Items')).toBeVisible();
  await waitFor(() => expect(button('Stock')).toHaveFocus());
});

it('version 4 on a phone has a bar of chosen entries and a drawer with the search', async () => {
  setWidth(500);
  show({ version: 4, mobile: { bottomBar: ['orders', 'reports', 'gone'] } }, { url: '/stock/monthly' });
  const bar = screen.getByRole('navigation', { name: 'Primary navigation' });
  expect([...bar.querySelectorAll('.sd-layout-bar__label')].map((label) => label.textContent)).toEqual([
    'Orders',
    'Reports',
    'More',
  ]);
  const reports = within(bar).getByRole('button', { name: 'Reports' });
  expect(reports).toHaveAttribute('aria-current', 'true');
  fireEvent.click(reports);
  const drawer = await screen.findByRole('dialog', { name: 'Back Office' });
  expect(within(drawer).getByRole('link', { name: 'Báo cáo tháng' })).toBeVisible();
  const input = within(drawer).getByRole('combobox');
  fireEvent.change(input, { target: { value: 'items' } });
  fireEvent.keyDown(input, { key: 'Escape' });
  expect(input).toHaveValue('');
  expect(screen.getByRole('dialog')).toBeVisible();
  fireEvent.change(input, { target: { value: 'items' } });
  fireEvent.click(within(drawer).getByRole('option'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(visits.at(-1)?.[0]).toBe('/stock/items');
  fireEvent.click(button('Search menu'));
  await waitFor(() => expect(screen.getByRole('combobox')).toHaveFocus());
});

it('runs the actions of the account and shows a new number of notifications', async () => {
  const listeners = new Set<(count: number) => void>();
  const action = vi.fn();
  show(
    { version: 3 },
    {
      configuration: {
        userInfo: { ...user, role: { text: 'Manager', icon: 'shield' } },
        notification: {
          action,
          count: {
            subscribe(listener: unknown) {
              const next = listener as (count: number) => void;
              listeners.add(next);
              return () => void listeners.delete(next);
            },
          },
        },
      },
    },
  );
  const trigger = button(/Trần Lan/);
  fireEvent.click(trigger);
  const menu = screen.getByRole('menu', { name: 'Trần Lan, lan@example.com, Manager' });
  const [notification, exit] = within(menu).getAllByRole('menuitem');
  act(() => listeners.forEach((listener) => listener(120)));
  expect(notification).toHaveTextContent('99+');
  notification!.focus();
  fireEvent.keyDown(notification!, { key: 'ArrowDown' });
  expect(exit).toHaveFocus();
  fireEvent.click(exit!);
  expect(signout).toHaveBeenCalledTimes(1);
  expect(trigger).toHaveFocus();
  expect(screen.queryByRole('menu')).toBeNull();
});

it('changes the context and loads the page again', () => {
  const reload = vi.fn();
  const runtime = {
    reload,
    onStorage: () => () => {},
    readMarker: () => null,
    writeMarker: () => true,
  };
  const context = {
    label: 'Store',
    items: [
      { id: 'hn', title: 'Hà Nội', subtitle: 'North' },
      { id: 'hcm', title: 'Sài Gòn' },
    ],
  };
  show({ version: 4, context }, { configuration: { contextRuntime: runtime } });
  const trigger = button(/^Hà Nội/);
  fireEvent.click(trigger);
  const dialog = screen.getByRole('dialog', { name: /store/i });
  const [north] = within(dialog).getAllByRole('button');
  expect(north).toHaveFocus();
  expect(north).toHaveAttribute('aria-current', 'true');
  fireEvent.keyDown(north!, { key: 'Escape' });
  expect(trigger).toHaveFocus();
  fireEvent.click(trigger);
  fireEvent.click(within(screen.getByRole('dialog')).getAllByRole('button')[1]!);
  expect(reload).toHaveBeenCalledTimes(1);
});

it('greets on the built-in pages and leads home', async () => {
  const view = show(
    { version: 3 },
    { page: <SdNotFoundPage />, configuration: { homeUrl: '/home' }, url: '/gone' },
  );
  expect(screen.getByRole('heading', { name: 'Hello, Trần Lan' })).toBeVisible();
  expect(screen.getByRole('heading', { name: '404 - Page not found' })).toBeVisible();
  fireEvent.click(button('Go back'));
  expect(visits.at(-1)?.[0]).toBe('/home');
  view.unmount();
  const other = show({ version: 3 }, { page: <SdForbiddenPage /> });
  expect(screen.getByRole('heading', { name: 'Access denied' })).toBeVisible();
  other.unmount();
  const home = show({ version: 3 }, { page: <SdHomePage /> });
  expect(screen.getByText('Workflow')).toBeVisible();
  home.unmount();
  show({ version: 3 }, { page: <SdHomePage />, configuration: { homeUrl: '/start' } });
  await waitFor(() => expect(visits.at(-1)).toEqual(['/start', { replace: true }]));
});

it('renders on a server and in strict mode', () => {
  const app = <App configuration={{ sidebar: { version: 4, mobile: { bottomBar: ['home'] } } }} />;
  expect(renderToString(app)).toContain('The page');
  const error = vi.spyOn(console, 'error');
  render(<StrictMode>{app}</StrictMode>);
  expect(error).not.toHaveBeenCalled();
});
