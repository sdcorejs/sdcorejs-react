import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SdStorageService } from '../../../services/storage/index.js';
import {
  SD_LAYOUT_CONTEXT_MARKER_KEY,
  createSdLayoutContextBrowserRuntime,
  type SdLayoutContextRuntime,
} from './context/context.runtime.js';
import {
  resolveSidebarV4,
  type ISdLayoutConfiguration,
  type SdLayoutContext,
} from './layout.configuration.js';
import { SdLayoutService } from './layout.service.js';
import type { SdLayoutMenu } from './menu/menu.model.js';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => vi.unstubAllGlobals());

const menus = ['a', 'b', 'c'].map(
  (id) => ({ id, title: id, path: '/' + id, permission: true }) as SdLayoutMenu,
);
const [a, b, c] = menus as [SdLayoutMenu, SdLayoutMenu, SdLayoutMenu];
const base: ISdLayoutConfiguration = {
  sidebar: { version: 1 },
  userInfo: { username: 'lan' },
  signout: () => {},
};
/** Every service stands for a page that loads: it reads the browser again. */
const load = (more: Partial<ISdLayoutConfiguration> = {}) =>
  new SdLayoutService({ ...base, ...more }, new SdStorageService());

it('has the user and the sidebar at once, or when the application answers', async () => {
  const now = load({ homeUrl: ' /start ' });
  expect(now.userInfo.value).toEqual({ username: 'lan' });
  expect(now.sidebar.value).toEqual({ version: 1 });
  expect(now.homeUrl).toBe('/start');
  expect(load({ homeUrl: ' ' }).homeUrl).toBe('/');

  const userInfo = vi.fn(async () => ({ username: 'minh' }));
  const later = load({
    userInfo,
    sidebar: () => ({
      subscribe(observer) {
        if (typeof observer === 'object') observer.next?.({ version: 3 });
        return () => {};
      },
    }),
  });
  expect(later.userInfo.value).toBeUndefined();
  expect(userInfo).not.toHaveBeenCalled();
  later.load();
  later.load();
  await vi.waitFor(() => expect(later.sidebar.value).toEqual({ version: 3 }));
  expect(later.userInfo.value).toEqual({ username: 'minh' });
  expect(userInfo).toHaveBeenCalledTimes(1);
});

it('stays empty when the application fails, and keeps what was set meanwhile', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const failed = load({ userInfo: () => Promise.reject(new Error('offline')) });
  failed.load();
  await vi.waitFor(() => expect(error).toHaveBeenCalled());
  expect(failed.userInfo.value).toBeUndefined();
  const early = load({ userInfo: async () => ({ username: 'old' }) });
  early.load();
  early.setUserInfo({ username: 'new' });
  await Promise.resolve();
  await Promise.resolve();
  expect(early.userInfo.value).toEqual({ username: 'new' });
});

it('remembers pins and recent pages for the next load', () => {
  const recent = { enabled: true, maxItems: 2 };
  const first = load().navigation;
  const heard = vi.fn();
  first.subscribe(heard);
  first.togglePinned(b);
  first.togglePinned(a);
  first.togglePinned(b);
  first.recordRecent(a, menus, recent);
  first.recordRecent(b, menus, recent);
  first.recordRecent(c, menus, recent);
  first.recordRecent(b, menus, recent);
  first.recordRecent(a, menus, { ...recent, enabled: false });
  first.patchVersion(3, { collapsed: true });
  first.setLocked(false);
  first.setLastGroup('x');
  expect(heard).toHaveBeenCalledTimes(10);
  const { snapshot } = load().navigation;
  expect(snapshot()).toEqual({
    pinnedKeys: ['id:a'],
    recentKeys: ['id:b', 'id:c'],
    versions: { 1: {}, 2: {}, 3: { collapsed: true } },
    locked: false,
    lastGroup: 'x',
  });
  expect(snapshot()).toBe(snapshot());
});

it('keeps the pin of an entry that is not there now', () => {
  const { navigation } = load();
  navigation.togglePinned(a);
  navigation.recordRecent(a, menus, { enabled: true, maxItems: 2 });
  // The permissions load later, or changed for a while.
  navigation.togglePinned(b);
  navigation.recordRecent(b, [b], { enabled: true, maxItems: 2 });
  expect(load().navigation.snapshot()).toMatchObject({ pinnedKeys: ['id:a', 'id:b'], recentKeys: ['id:b'] });
});

it('reads the entries that Angular keeps, also those of its early releases', () => {
  const old = new SdStorageService().create('e81da122-5dab-4250-b309-64197fb19d44');
  old.set({ children: [{ id: 'a' }, { path: '/b' }, {}] });
  expect(load().navigation.snapshot().pinnedKeys).toEqual(['id:a', 'path:/b']);
  const keys = new SdStorageService().create('4bdc7f80-9ff4-4fe0-908f-6c9f7fe4100a');
  keys.set(['id:c', 4, 'id:c', ' ']);
  expect(load().navigation.snapshot().pinnedKeys).toEqual(['id:c']);
  keys.set('broken');
  expect(load().navigation.snapshot().pinnedKeys).toEqual([]);
});

it('keeps users apart, also when the user is known late', async () => {
  let user: string | undefined;
  const service = load({ storageNamespace: () => user });
  service.navigation.togglePinned(c);
  user = 'lan';
  const heard = vi.fn();
  service.navigation.subscribe(heard);
  expect(service.navigation.snapshot().pinnedKeys).toEqual([]);
  expect(heard).not.toHaveBeenCalled();
  await Promise.resolve();
  expect(heard).toHaveBeenCalledTimes(1);
  service.navigation.togglePinned(a);
  service.storage.writeContext({ id: '1', title: 'Store' });
  user = 'minh';
  expect(service.navigation.snapshot().pinnedKeys).toEqual([]);
  expect(service.storage.readContext()).toBeNull();
  service.navigation.togglePinned(b);
  service.storage.clear();
  expect(load({ storageNamespace: 'minh' }).navigation.snapshot().pinnedKeys).toEqual([]);
  expect(load({ storageNamespace: ' lan ' }).navigation.snapshot().pinnedKeys).toEqual(['id:a']);
  expect(load({ storageNamespace: ' ' }).navigation.snapshot().pinnedKeys).toEqual(['id:c']);
});

const stores: SdLayoutContext[] = [
  { id: '1', title: 'Hà Nội', subtitle: 'Kho' },
  { id: '2', title: 'Đà Nẵng' },
];
function fakeRuntime() {
  let marker: string | null | undefined = null;
  let hear = () => {};
  const runtime = {
    reload: vi.fn(),
    onStorage: vi.fn((listener: () => void) => {
      hear = listener;
      return () => {
        hear = () => {};
      };
    }),
    readMarker: () => marker,
    writeMarker: vi.fn((value: string | null) => {
      if (marker === undefined) return false;
      marker = value;
      return true;
    }),
  } satisfies SdLayoutContextRuntime;
  return { runtime, otherTab: () => hear(), block: () => (marker = undefined), marker: () => marker };
}

it('takes the first context on the first visit and loads the page once', () => {
  const { runtime, marker } = fakeRuntime();
  const first = load({ contextRuntime: runtime });
  expect(first.context.getCurrentContext()).toBeNull();
  first.context.syncItems([null as never, { id: ' ', title: 'x' }, ...stores, { id: '1', title: 'again' }]);
  expect(first.context.state.value.items).toEqual(stores);
  expect(first.context.getCurrentContext()).toEqual(stores[0]);
  expect(runtime.reload).toHaveBeenCalledTimes(1);
  expect(marker()).toBe('1');
  const next = load({ contextRuntime: runtime });
  expect(next.context.getCurrentContext()).toEqual(stores[0]);
  next.context.syncItems(stores);
  next.context.syncItems(stores);
  expect(runtime.reload).toHaveBeenCalledTimes(1);
  expect(marker()).toBeNull();
});

it('changes the context by loading the page again', () => {
  const { runtime } = fakeRuntime();
  load({ contextRuntime: runtime }).context.syncItems(stores);
  runtime.reload.mockClear();
  const { context } = load({ contextRuntime: runtime });
  context.setCurrentContext('2');
  expect(context.state.value.switchingId).toBeNull();
  context.syncItems(stores);
  context.setCurrentContext('1');
  context.setCurrentContext('9');
  expect(runtime.reload).not.toHaveBeenCalled();
  context.setCurrentContext('2');
  context.setCurrentContext('1');
  context.reload();
  expect(runtime.reload).toHaveBeenCalledTimes(1);
  expect(context.state.value).toMatchObject({ switchingId: '2', current: { id: '1' } });
  expect(load({ contextRuntime: runtime }).context.getCurrentContext()).toEqual(stores[1]);
});

it('says that a change failed when the browser does not keep it', () => {
  const { runtime } = fakeRuntime();
  load({ contextRuntime: runtime }).context.syncItems(stores);
  runtime.reload.mockClear();
  const { context } = load({ contextRuntime: runtime });
  context.syncItems(stores);
  const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('full');
  });
  context.setCurrentContext('2');
  expect(context.state.value).toMatchObject({ switchFailed: true, switchingId: null, current: { id: '1' } });
  expect(runtime.reload).not.toHaveBeenCalled();
  write.mockRestore();
  context.setCurrentContext('2');
  expect(context.state.value.switchFailed).toBe(false);
  expect(runtime.reload).toHaveBeenCalledTimes(1);
});

it('follows a renamed item, and goes to the first one when the stored one is gone', () => {
  const { runtime } = fakeRuntime();
  load({ contextRuntime: runtime }).context.syncItems(stores);
  runtime.reload.mockClear();
  const { context } = load({ contextRuntime: runtime });
  context.syncItems([]);
  expect(context.getCurrentContext()).toEqual(stores[0]);
  context.syncItems([stores[1]!, { id: '1', title: 'Thủ đô' }]);
  expect(context.getCurrentContext()).toEqual({ id: '1', title: 'Thủ đô' });
  expect(runtime.reload).not.toHaveBeenCalled();
  context.syncItems([stores[1]!]);
  expect(context.getCurrentContext()).toEqual(stores[1]);
  expect(runtime.reload).toHaveBeenCalledTimes(1);
});

it('never loads twice for one context, and warns once', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { runtime, block } = fakeRuntime();
  let user: string | undefined;
  // The user is known only after the context was read, on every page.
  for (let index = 0; index < 3; index++) {
    user = undefined;
    const { context } = load({ contextRuntime: runtime, storageNamespace: () => user });
    context.getCurrentContext();
    user = 'lan';
    context.syncItems(stores);
    context.syncItems(stores);
  }
  expect(runtime.reload).toHaveBeenCalledTimes(1);
  expect(warn).toHaveBeenCalledTimes(2);
  block();
  localStorage.clear();
  const { context } = load({ contextRuntime: runtime });
  context.syncItems(stores);
  expect(context.getCurrentContext()).toEqual(stores[0]);
  expect(runtime.reload).toHaveBeenCalledTimes(1);
});

it('tells when another tab works in another context', () => {
  const { runtime, otherTab } = fakeRuntime();
  load({ contextRuntime: runtime }).context.syncItems(stores);
  const { context } = load({ contextRuntime: runtime });
  context.syncItems(stores);
  const stop = context.listen();
  const other = load({ contextRuntime: fakeRuntime().runtime });
  other.context.syncItems(stores);
  other.context.setCurrentContext('2');
  otherTab();
  expect(context.state.value).toMatchObject({ changedElsewhere: true, current: { id: '1' } });
  // New items of the application do not pull this tab along.
  context.syncItems([...stores]);
  expect(context.getCurrentContext()?.id).toBe('1');
  load({ contextRuntime: runtime }).storage.clear();
  otherTab();
  expect(context.state.value.changedElsewhere).toBe(true);
  load().storage.writeContext(stores[0]!);
  otherTab();
  expect(context.state.value.changedElsewhere).toBe(false);
  stop();
});

it('uses the window: reload, changes of its own storage, and a note for this tab', () => {
  const runtime = createSdLayoutContextBrowserRuntime(window);
  const heard = vi.fn();
  const stop = runtime.onStorage(heard);
  window.dispatchEvent(new StorageEvent('storage', { storageArea: sessionStorage }));
  expect(heard).not.toHaveBeenCalled();
  window.dispatchEvent(new StorageEvent('storage', { storageArea: localStorage }));
  window.dispatchEvent(new StorageEvent('storage'));
  expect(heard).toHaveBeenCalledTimes(2);
  stop();
  window.dispatchEvent(new StorageEvent('storage', { storageArea: localStorage }));
  expect(heard).toHaveBeenCalledTimes(2);
  expect(runtime.readMarker()).toBeNull();
  expect(runtime.writeMarker('1')).toBe(true);
  expect(sessionStorage.getItem(SD_LAYOUT_CONTEXT_MARKER_KEY)).toBe('1');
  expect(runtime.writeMarker(null)).toBe(true);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {});
  expect(runtime.writeMarker('2')).toBe(false);

  const blocked = createSdLayoutContextBrowserRuntime({
    get sessionStorage(): Storage {
      throw new Error('blocked');
    },
  } as unknown as Window);
  expect([blocked.readMarker(), blocked.writeMarker('1')]).toEqual([undefined, false]);
  const none = createSdLayoutContextBrowserRuntime(null);
  none.reload();
  none.onStorage(heard)();
  expect([none.readMarker(), none.writeMarker('1')]).toEqual([undefined, false]);
});

it('fills in the defaults of version 4 and drops values it does not know', () => {
  expect(resolveSidebarV4({ version: 4 })).toEqual({
    version: 4,
    defaultCollapsed: false,
    itemShape: 'pill',
    density: 'compact',
    collapsedGroup: 'flyout',
    bottomBar: [],
  });
  const odd = { version: 4, itemShape: 'x', density: 'x', collapsedGroup: 'x' } as never;
  expect(resolveSidebarV4(odd)).toMatchObject({
    itemShape: 'pill',
    density: 'compact',
    collapsedGroup: 'flyout',
  });
  expect(
    resolveSidebarV4({ version: 4, mobile: { bottomBar: [' a', 'a', '', 4 as never, 'b', 'c', 'd', 'e'] } })
      .bottomBar,
  ).toEqual(['a', 'b', 'c', 'd']);
});
