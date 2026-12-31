// Cases adapted from SDCoreJS Angular v19 at 085d4788d (components/tab-router specs), MIT.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfigProvider } from 'antd';
import { StrictMode, createContext, use, useEffect, useState, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { useQueryParamState } from '../../../core/query-param.js';
import { SdServicesProvider, useSdServices, useSdUnsavedChanges } from '../../../services/index.js';
import { SdTabRouterOutlet, SdTabRouterService, useSdTab, type SdTabNavigateOptions } from '../index.js';
import type { SdTabOptions, SdTabRouterOutletProps } from '../index.js';

interface Location {
  url: string;
  key: number;
  state?: unknown;
}
/** A router in memory. The pages read the address from it, as with the hooks of a real one. */
const LocationContext = createContext('');
const log: string[] = [];
let go: (url: string, options?: SdTabNavigateOptions) => void;
let where: () => Location;
/** Back or Forward: an entry of the history with its own key and state. */
let setWhere: (location: Location) => void;
const navigations: [string, SdTabNavigateOptions][] = [];

let keys = 0;

let options: Record<string, SdTabOptions | undefined> = {};
function Page({ name }: { name: string }) {
  const [text, setText] = useState('');
  const tab = useSdTab({ name, ...options[name] });
  useEffect(() => {
    log.push('+' + name);
    return () => void log.push('-' + name);
  }, [name]);
  return (
    <>
      <h1>{name}</h1>
      <output data-testid={'address ' + name}>{use(LocationContext)}</output>
      <output data-testid={'tab ' + name}>
        {tab ? `${tab.tab.url}${tab.tab.search} ${tab.active}` : 'no tab'}
      </output>
      <input aria-label={'Text of ' + name} value={text} onChange={(event) => setText(event.target.value)} />
      <button onClick={() => void tab?.close()}>Close {name}</button>
    </>
  );
}
function Dirty({ name }: { name: string }) {
  const [dirty, setDirty] = useState(false);
  useSdUnsavedChanges({ id: 'form', isDirty: dirty, discard: () => void log.push('discard ' + name) });
  useSdTab({ name, dirty });
  return <button onClick={() => setDirty(!dirty)}>Edit {name}</button>;
}
function Filter() {
  const [value, setValue] = useState('');
  useQueryParamState({ name: 'q', value: value || null, ready: true, apply: setValue });
  return <input aria-label="Filter" value={value} onChange={(event) => setValue(event.target.value)} />;
}
const pages: Record<string, ReactNode> = {
  '/a': <Page name="A" />,
  '/b': <Page name="B" />,
  '/c': <Page name="C" />,
  '/x': <Dirty name="X" />,
  '/y': <Dirty name="Y" />,
  '/list': <Filter />,
  '/other': <Filter />,
  '/': <Page name="Home" />,
};
let services: ReturnType<typeof useSdServices>;
function App({
  start,
  page,
  ...props
}: { start: string; page?: ReactNode } & Partial<SdTabRouterOutletProps>) {
  const [location, setLocation] = useState<Location>({ url: start, key: 0 });
  const provided = useSdServices();
  useEffect(() => {
    services = provided;
    where = () => location;
    setWhere = setLocation;
    go = (url, options = {}) => {
      navigations.push([url, options]);
      setLocation({ url, key: ++keys, state: options.state });
    };
  }, [provided, location]);
  const [navigate] = useState(() => (url: string, options: SdTabNavigateOptions) => go(url, options));
  const path = location.url.replace(/[?#].*/, '');
  const element = page ?? pages[path];
  return (
    <SdTabRouterOutlet
      url={location.url}
      navigationKey={String(location.key)}
      state={location.state}
      onNavigate={navigate}
      {...props}
    >
      {element && <LocationContext value={location.url}>{element}</LocationContext>}
    </SdTabRouterOutlet>
  );
}
function show(props: Parameters<typeof App>[0], strict = false) {
  const app = (next: Parameters<typeof App>[0]) => (
    <ConfigProvider theme={{ token: { motion: false } }}>
      <SdCoreProvider configuration={{ language: 'en' }}>
        <SdServicesProvider>
          <App {...next} />
        </SdServicesProvider>
      </SdCoreProvider>
    </ConfigProvider>
  );
  const Mode = strict ? StrictMode : ({ children }: { children: ReactNode }) => children;
  const view = render(<Mode>{app(props)}</Mode>);
  return { ...view, update: (next: Parameters<typeof App>[0]) => view.rerender(<Mode>{app(next)}</Mode>) };
}
const visit = async (url: string, options?: SdTabNavigateOptions) => act(async () => go(url, options));
const tabs = () => screen.queryAllByRole('tab', { hidden: true });
const names = () => tabs().map((tab) => tab.textContent);
const tab = (name: string) => screen.getByRole('tab', { name: new RegExp('^' + name) });
const openTab = () => tabs().find((tab) => tab.getAttribute('aria-selected') === 'true')?.textContent;
const panes = () => [...document.querySelectorAll<HTMLElement>('[role="tabpanel"]')];
const bar = () => document.querySelector('.sd-tab-router__bar')!;
/** Three open tabs: A, B and the open C. */
async function three(props: Partial<SdTabRouterOutletProps> = {}) {
  const view = show({ start: '/a', ...props });
  await visit('/b');
  await visit('/c');
  return view;
}

beforeEach(() => {
  log.length = 0;
  navigations.length = 0;
  options = {};
  document.title = 'Portal';
});
afterEach(() => {
  document.title = '';
});

describe('pages of the router', () => {
  it('opens every address in a tab and keeps its page', async () => {
    show({ start: '/a' });
    expect(names()).toEqual(['A']);
    expect(bar()).toHaveAttribute('data-hidden');
    await userEvent.type(screen.getByLabelText('Text of A'), 'kept');
    await visit('/b?x=1#top');
    expect(names()).toEqual(['A', 'B']);
    expect(bar()).not.toHaveAttribute('data-hidden');
    expect(openTab()).toBe('B');
    expect(screen.getByTestId('tab A')).toHaveTextContent('/a false');
    expect(screen.getByTestId('tab B')).toHaveTextContent('/b?x=1 true');
    // The page in the background still sees its own address.
    expect(screen.getByTestId('address A')).toHaveTextContent('/a');
    await visit('/a');
    expect(screen.getByLabelText('Text of A')).toHaveValue('kept');
    expect(log).toEqual(['+A', '+B']);
    expect(panes().map((pane) => pane.dataset['active'])).toEqual(['true', 'false']);
    for (const [index, pane] of panes().entries()) {
      expect(tabs()[index]).toHaveAttribute('aria-controls', pane.id);
      expect(pane).toHaveAttribute('aria-labelledby', tabs()[index]!.id);
    }
  });

  it('starts each page once in StrictMode, and keeps the tabs', async () => {
    show({ start: '/a' }, true);
    await visit('/b');
    expect(names()).toEqual(['A', 'B']);
    expect(document.querySelectorAll('h1')).toHaveLength(2);
    await visit('/a');
    expect(openTab()).toBe('A');
    await userEvent.click(tab('B'));
    await userEvent.click(screen.getByRole('button', { name: 'Close B' }));
    expect(names()).toEqual(['A']);
    expect(where().url).toBe('/a');
  });

  it('takes another query or fragment of the same path for the same tab, and goes back to the last one', async () => {
    show({ start: '/a?p=1' });
    await visit('/a?p=2#row');
    await visit('/b');
    expect(names()).toEqual(['A', 'B']);
    expect(log).toEqual(['+A', '+B']);
    await userEvent.click(tab('A'));
    expect(navigations.at(-1)).toEqual(['/a?p=2#row', { state: { switchTab: true } }]);
    expect(screen.getByTestId('tab A')).toHaveTextContent('/a?p=2 true');
  });

  it('goes to the last fragment of the next tab after the open one closed', async () => {
    const service = new SdTabRouterService();
    show({ start: '/a#end', service });
    await visit('/b');
    await act(async () => service.close());
    expect(navigations.at(-1)).toEqual(['/a#end', { state: { switchTab: true } }]);
    await visit('/b');
    await visit('/a');
    await visit('/b');
    // The last address had none.
    await userEvent.click(tab('A'));
    expect(navigations.at(-1)).toEqual(['/a', { state: { switchTab: true } }]);
  });

  it('does not reload or replace a tab again on the way back to it', async () => {
    await three();
    const back = async (location: Location) => act(async () => setWhere(location));
    await visit('/a', { state: { forceReload: true } });
    const reloaded = where();
    await visit('/x', { state: { replaceTab: true } });
    const replaced = where();
    expect(names()).toEqual(['B', 'C', 'X']);
    await visit('/b');
    log.length = 0;
    await back(replaced);
    expect(names()).toEqual(['B', 'C', 'X']);
    expect(openTab()).toMatch(/^X/);
    // The tab was replaced, so its address opens it anew. Nothing else goes.
    await back(reloaded);
    expect(names()).toEqual(['B', 'C', 'X', 'A']);
    await back(replaced);
    await back(reloaded);
    expect(log).toEqual(['+A']);
  });

  it('replaces the open tab, also with a page that is open already', async () => {
    await three();
    await visit('/x', { state: { replaceTab: true } });
    expect(names()).toEqual(['A', 'B', 'X']);
    expect(log).toContain('-C');
    await visit('/a', { state: { replaceTab: true } });
    expect(names()).toEqual(['A', 'B']);
    expect(openTab()).toBe('A');
    expect(log.filter((line) => line === '+A')).toHaveLength(1);
  });

  it('starts a page again in its place, also for the address of the open tab', async () => {
    await three();
    await visit('/a', { state: { forceReload: true } });
    expect(names()).toEqual(['A', 'B', 'C']);
    expect(log.slice(3)).toEqual(['-A', '+A']);
    await visit('/a', { state: { forceReload: true } });
    expect(log.slice(5)).toEqual(['-A', '+A']);
    // Together with `replaceTab` the place moves up with the tab that left.
    await visit('/b', { state: { forceReload: true, replaceTab: true } });
    expect(names()).toEqual(['B', 'C']);
    expect(openTab()).toBe('B');
  });

  it('shows no page while the address has none, and the tabs lead back', async () => {
    show({ start: '/a' });
    await visit('/nothing');
    expect(openTab()).toBeUndefined();
    expect(bar()).not.toHaveAttribute('data-hidden');
    await userEvent.click(tab('A'));
    expect(where().url).toBe('/a');
    expect(openTab()).toBe('A');
    expect(log).toEqual(['+A']);
  });

  it('names a tab after the page, else after the application, else after its address', async () => {
    options['A'] = { icon: 'home', tooltip: 'First' };
    const { update } = show({ start: '/a', info: { name: 'Route', icon: 'list' } });
    expect(names()).toEqual(['A']);
    expect(tabs()[0]!.querySelector('.sd-tab-router__icon')).toHaveAttribute('data-color', 'primary');
    await visit('/list');
    expect(names()).toEqual(['A', 'Route']);
    update({ start: '/a', info: { name: 'Renamed', color: 'success' } });
    expect(names()).toEqual(['A', 'Renamed']);
    update({ start: '/a' });
    expect(names()).toEqual(['A', '/list']);
  });

  it('shows the page alone while disabled', async () => {
    const { update } = await three();
    update({ start: '/a', disabled: true });
    expect(tabs()).toHaveLength(0);
    expect(screen.getByRole('heading')).toHaveTextContent('C');
    expect(screen.getByTestId('tab C')).toHaveTextContent('no tab');
  });

  it('warns about too many tabs', { timeout: 30_000 }, async () => {
    const element = <p>Page</p>;
    show({ start: '/0', page: element });
    const warning = vi.spyOn(services.notify, 'warning');
    for (let index = 1; index < 30; index++) await visit('/' + index);
    expect(warning).not.toHaveBeenCalled();
    await visit('/30');
    expect(warning).toHaveBeenCalledExactlyOnceWith('You have opened too many tabs.');
  });
});

describe('closing', () => {
  it('opens the tab on the right, else the one on the left, else the start page', async () => {
    await three();
    await visit('/b');
    await userEvent.click(screen.getByRole('button', { name: 'Close B' }));
    expect(names()).toEqual(['A', 'C']);
    expect(where()).toMatchObject({ url: '/c', state: { switchTab: true } });
    await userEvent.click(screen.getByRole('button', { name: 'Close C' }));
    expect(where().url).toBe('/a');
    await userEvent.click(screen.getByRole('button', { name: 'Close A' }));
    expect(where().url).toBe('/');
    expect(names()).toEqual(['Home']);
    expect(log).toEqual(['+A', '+B', '+C', '-B', '-C', '-A', '+Home']);
  });

  it('closes a tab in the background without going anywhere', async () => {
    await three();
    const before = navigations.length;
    fireEvent(
      screen.getByRole('tab', { name: 'A' }),
      new MouseEvent('auxclick', { bubbles: true, button: 1 }),
    );
    await waitFor(() => expect(names()).toEqual(['B', 'C']));
    expect(navigations).toHaveLength(before);
    expect(log.at(-1)).toBe('-A');
  });

  it.each([
    ['returns false', () => false],
    ['answers no later', () => Promise.resolve(false)],
    [
      'throws',
      () => {
        throw new Error('no');
      },
    ],
    ['rejects', () => Promise.reject(new Error('no'))],
  ])('keeps a page whose beforeClose %s', async (_, beforeClose) => {
    options['C'] = { beforeClose };
    const service = new SdTabRouterService();
    await three({ service });
    await act(async () => expect(await service.close()).toBe(false));
    expect(names()).toEqual(['A', 'B', 'C']);
  });

  it('asks a page once at a time, and closes it on yes', async () => {
    let answer!: (close: boolean) => void;
    const beforeClose = vi.fn(() => new Promise<boolean>((resolve) => (answer = resolve)));
    options['C'] = { beforeClose };
    const service = new SdTabRouterService();
    await three({ service });
    const first = service.close();
    expect(await service.close()).toBe(false);
    expect(beforeClose).toHaveBeenCalledOnce();
    await act(async () => {
      answer(true);
      expect(await first).toBe(true);
    });
    expect(names()).toEqual(['A', 'B']);
  });

  it('closes the other tabs one after the other, and keeps those that refuse', async () => {
    options['A'] = { beforeClose: () => false };
    const service = new SdTabRouterService();
    await three({ service });
    await act(async () => service.closeOthers(service.tabs.value[1]));
    expect(names()).toEqual(['A', 'B']);
    // The open tab closed, so the one that stays opens.
    expect(where().url).toBe('/b');
    expect(service.currentTab).toMatchObject({ url: '/b', isActive: true, info: { name: 'B' } });
  });

  it.each([
    ['started again', () => visit('/b', { state: { forceReload: true } })],
    [
      'closed',
      (service: SdTabRouterService) => act(async () => void (await service.close(service.tabs.value[1]))),
    ],
  ] as const)('closes no other tab when the one to keep was %s meanwhile', async (_, meanwhile) => {
    let answer!: (close: boolean) => void;
    const asked = vi.fn(() => true);
    options['A'] = { beforeClose: () => new Promise<boolean>((resolve) => (answer = resolve)) };
    options['C'] = { beforeClose: asked };
    const service = new SdTabRouterService();
    await three({ service });
    const closing = service.closeOthers(service.tabs.value[1]);
    await meanwhile(service);
    const left = names();
    await act(async () => {
      answer(true);
      await closing;
    });
    expect(names()).toEqual(left);
    expect(names()).toContain('A');
    // The question of the next page would be about a request that is over.
    expect(asked).not.toHaveBeenCalled();
  });

  it('gives the tabs up together with the outlet', async () => {
    const service = new SdTabRouterService();
    const { unmount } = await three({ service });
    expect(service.tabs.value.map(({ url }) => url)).toEqual(['/a', '/b', '/c']);
    unmount();
    await waitFor(() => expect(service.tabs.value).toEqual([]));
    expect(await service.close()).toBe(false);
  });
});

describe('unsaved changes', () => {
  const dialog = () => screen.findByRole('dialog');
  async function edited() {
    const service = new SdTabRouterService();
    show({ start: '/x', service });
    await userEvent.click(screen.getByRole('button', { name: 'Edit X' }));
    await visit('/y');
    return service;
  }

  it('marks the tab, and asks before it closes', async () => {
    const service = await edited();
    expect(tab('X')).toHaveAccessibleName('X Unsaved changes');
    let closed: Promise<boolean>;
    act(() => void (closed = service.close(service.tabs.value[0])));
    await userEvent.click(within(await dialog()).getByRole('button', { name: 'Stay' }));
    expect(await closed!).toBe(false);
    expect(names()).toEqual(['X Unsaved changes', 'Y']);
    act(() => void (closed = service.close(service.tabs.value[0])));
    await userEvent.click(within(await dialog()).getByRole('button', { name: 'Discard changes' }));
    await act(async () => expect(await closed!).toBe(true));
    expect(log).toEqual(['discard X']);
    expect(names()).toEqual(['Y']);
  });

  it('leaves the pages in the background out of a question about the open one', async () => {
    await edited();
    const { unsavedChanges } = services;
    expect(unsavedChanges.registrations.value).toHaveLength(2);
    // Nothing to ask: Y has no changes, and X stays alive.
    expect(await unsavedChanges.confirmLeave({ reason: 'navigation' })).toBe(true);
    expect(await unsavedChanges.confirmLeave({ reason: 'close' })).toBe(true);
    // Leaving the application takes all of them.
    let leave: Promise<boolean>;
    act(() => void (leave = unsavedChanges.confirmLeave()));
    await userEvent.click(within(await dialog()).getByRole('button', { name: 'Stay' }));
    expect(await leave!).toBe(false);
  });

  it('asks about the page of the tab in a guard of its own', async () => {
    const service = await edited();
    const confirmLeave = vi.fn(() => services.unsavedChanges.confirmLeave({ reason: 'close' }));
    options['A'] = { beforeClose: confirmLeave };
    await visit('/a');
    await visit('/y');
    // A has nothing to lose, whatever X holds.
    await act(async () => expect(await service.close(service.tabs.value[2])).toBe(true));
    expect(confirmLeave).toHaveBeenCalledOnce();
    expect(names()).toEqual(['X Unsaved changes', 'Y']);
  });
});

describe('query strings', () => {
  it('writes the address for the open tab only', async () => {
    show({ start: '/list?q=one', info: { name: 'List' } });
    const filter = () => screen.getAllByLabelText<HTMLInputElement>('Filter');
    expect(filter()[0]).toHaveValue('one');
    fireEvent.change(filter()[0]!, { target: { value: 'two' } });
    await waitFor(() => expect(where().url).toBe('/list?q=two'));
    expect(navigations.at(-1)![1]).toMatchObject({ replace: true });
    await visit('/other');
    expect(filter().map(({ value }) => value)).toEqual(['two', '']);
    // A page in the background keeps its filter for the next visit.
    fireEvent.change(filter()[0]!, { target: { value: 'three' } });
    await act(async () => {});
    expect(where().url).toBe('/other');
    await userEvent.click(tabs()[0]!);
    expect(where().url).toBe('/list?q=three');
    expect(filter()[0]).toHaveValue('three');
    // An address the application opens reaches the page.
    await visit('/list?q=four');
    expect(filter()[0]).toHaveValue('four');
  });

  it('keeps the state of the application, without what it asked of the tabs', async () => {
    show({ start: '/a' });
    await visit('/list#end', { state: { forceReload: true, from: 'menu' } });
    fireEvent.change(screen.getByLabelText('Filter'), { target: { value: 'x' } });
    await waitFor(() => expect(where()).toMatchObject({ url: '/list?q=x#end', state: { from: 'menu' } }));
    expect(where().state).not.toHaveProperty('forceReload');
    expect(names()).toHaveLength(2);
  });
});

describe('title of the browser', () => {
  it('follows the open tab only when asked, and comes back', async () => {
    const { update, unmount } = show({ start: '/x' });
    expect(document.title).toBe('Portal');
    update({ start: '/x', syncBrowserTitle: true });
    expect(document.title).toBe('X – Portal');
    await userEvent.click(screen.getByRole('button', { name: 'Edit X' }));
    expect(document.title).toBe('● X – Portal');
    await visit('/b');
    expect(document.title).toBe('B – Portal');
    update({ start: '/x', syncBrowserTitle: true, disabled: true });
    expect(document.title).toBe('Portal');
    update({ start: '/x', syncBrowserTitle: true });
    expect(document.title).toBe('B – Portal');
    unmount();
    expect(document.title).toBe('Portal');
  });
});

describe('bar', () => {
  it('has one tab stop, and the arrow keys move through it', async () => {
    await three();
    expect(screen.getByRole('tablist')).toHaveAttribute(
      'aria-owns',
      tabs()
        .map(({ id }) => id)
        .join(' '),
    );
    const stops = () => tabs().map(({ tabIndex }) => tabIndex);
    expect(stops()).toEqual([-1, -1, 0]);
    tab('C').focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(tab('A')).toHaveFocus();
    expect(stops()).toEqual([0, -1, -1]);
    expect(openTab()).toBe('C');
    await userEvent.keyboard('{ArrowLeft}');
    expect(tab('C')).toHaveFocus();
    await userEvent.keyboard('{Home}');
    expect(tab('A')).toHaveFocus();
    await userEvent.keyboard('{End}{ArrowLeft}');
    expect(tab('B')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(openTab()).toBe('B');
    expect(tab('B')).toHaveFocus();
    await userEvent.keyboard('{Home}');
    act(() => tab('A').blur());
    expect(stops()).toEqual([-1, 0, -1]);
  });

  it('closes with Delete and moves the focus to the neighbour, and to the page at the end', async () => {
    await three();
    act(() => tab('A').focus());
    await userEvent.keyboard('{Delete}');
    expect(names()).toEqual(['B', 'C']);
    expect(tab('B')).toHaveFocus();
    await userEvent.keyboard('{End}{Delete}');
    expect(names()).toEqual(['B']);
    expect(panes()[0]).toHaveFocus();
  });

  it('closes with its button, which is no tab stop', async () => {
    await three();
    const close = screen.getByRole('button', { name: 'Close tab B' });
    expect(close).toHaveAttribute('tabindex', '-1');
    await userEvent.click(close);
    expect(names()).toEqual(['A', 'C']);
    expect(openTab()).toBe('C');
  });

  it('tells the full name only when it is cut', async () => {
    options['B'] = { tooltip: 'Long story' };
    await three();
    await userEvent.hover(tab('B'));
    await waitFor(() => expect(screen.getByText('Long story')).toBeVisible());
    await userEvent.unhover(tab('B'));
    const name = tab('A').querySelector('.sd-tab-router__name')!;
    vi.spyOn(name, 'scrollWidth', 'get').mockReturnValue(200);
    await userEvent.hover(tab('A'));
    await waitFor(() =>
      expect([...document.querySelectorAll('.sd-tooltip')].map((tip) => tip.textContent)).toContain('A'),
    );
  });

  it('opens a menu at the pointer, or under the tab from the keyboard', async () => {
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(800);
    await three();
    fireEvent.contextMenu(tab('B'), { button: 2, clientX: 40, clientY: 20 });
    const items = () => screen.getAllByRole('menuitem');
    expect(items().map((item) => item.textContent)).toEqual(['Close tab', 'Close other tabs']);
    expect(items()[0]).toHaveFocus();
    expect(screen.getByRole('menu', { name: 'B' })).toHaveStyle({ left: '40px' });
    await userEvent.keyboard('{ArrowDown}');
    expect(items()[1]).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(items()[0]).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(tab('B')).toHaveFocus();
    fireEvent.contextMenu(tab('B'), { button: 0 });
    fireEvent.click(items()[1]!);
    await waitFor(() => expect(names()).toEqual(['B']));
    expect(openTab()).toBe('B');
    expect(where().url).toBe('/b');
  });

  it('puts the tooltip away while a menu is open, so that one Escape closes the menu', async () => {
    options['B'] = { tooltip: 'Long story' };
    await three();
    await userEvent.hover(tab('B'));
    await waitFor(() => expect(screen.getByText('Long story')).toBeVisible());
    fireEvent.contextMenu(tab('B'), { button: 2, clientX: 40, clientY: 20 });
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('closes the menu with a press outside', async () => {
    await three();
    fireEvent.contextMenu(tab('A'), { button: 2 });
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.contextMenu(tab('A'), { button: 2 });
    fireEvent.click(screen.getAllByRole('menuitem')[0]!);
    await waitFor(() => expect(names()).toEqual(['B', 'C']));
  });

  it('lists every tab when they do not fit', async () => {
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(900);
    await three();
    const button = screen.getByRole('button', { name: '3 Tab list' });
    await userEvent.click(button);
    const list = screen.getByRole('dialog', { name: '3 open tabs' });
    const rows = () => within(list).getAllByRole('listitem');
    expect(rows().map((row) => row.textContent)).toEqual(['A', 'B', 'C']);
    expect(within(rows()[2]!).getByRole('button', { name: 'C' })).toHaveAttribute('aria-current', 'page');
    const close = within(rows()[0]!).getByRole('button', { name: 'Close tab' });
    expect(close).toHaveAccessibleDescription('A');
    await userEvent.click(close);
    expect(rows().map((row) => row.textContent)).toEqual(['B', 'C']);
    expect(within(rows()[0]!).getByRole('button', { name: 'B' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: '2 Tab list' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'B' }));
    expect(openTab()).toBe('B');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: '2 Tab list' })).toHaveFocus();
  });

  it('scrolls sideways with the wheel while the tabs do not fit', async () => {
    await three();
    const list = document.querySelector('.sd-tab-router__scroller')!;
    const roll = (deltaY: number) => {
      const event = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true });
      list.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(roll(50)).toBe(false);
    vi.spyOn(list, 'scrollWidth', 'get').mockReturnValue(900);
    // Without a layout, jsdom scrolls to places that a browser does not have.
    list.scrollLeft = 0;
    expect(roll(50)).toBe(true);
    expect(list.scrollLeft).toBe(50);
    fireEvent.scroll(list);
    expect(document.querySelector('.sd-tab-router__fade[data-side="start"]')).not.toBeNull();
  });

  it('takes a new order from the mouse, and the old one back with Escape', async () => {
    await three();
    const place = (name: string, left: number) =>
      vi
        .spyOn(tab(name).closest<HTMLElement>('[data-reorder]')!, 'getBoundingClientRect')
        .mockReturnValue(new DOMRect(left, 0, 100, 34));
    ['A', 'B', 'C'].forEach((name, index) => place(name, index * 100));
    const press = (type: string, clientX: number, target: Element | Window = window) =>
      fireEvent(
        target,
        new MouseEvent(type, { bubbles: true, clientX, clientY: 10, button: 0 }) as unknown as PointerEvent,
      );
    const start = () => {
      const event = new MouseEvent('pointerdown', { bubbles: true, clientX: 50, clientY: 10, button: 0 });
      Object.assign(event, { pointerType: 'mouse' });
      fireEvent(tab('A'), event);
    };
    start();
    press('pointermove', 100);
    press('pointermove', 270);
    expect(names()).toEqual(['B', 'C', 'A']);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(names()).toEqual(['A', 'B', 'C']);
    start();
    press('pointermove', 100);
    press('pointermove', 170);
    press('pointerup', 170);
    expect(names()).toEqual(['B', 'A', 'C']);
    // The pages stay where they are, so none of them loses its scroll position.
    expect(panes().map((pane) => within(pane).getByRole('heading', { hidden: true }).textContent)).toEqual([
      'A',
      'B',
      'C',
    ]);
    expect(log).toEqual(['+A', '+B', '+C']);
  });
});
