import { expect, it, vi } from 'vitest';
import { Utilities } from '@sdcorejs/utils/fns';
import {
  collectMatchedMenuPaths,
  containsMenuPath,
  isMenuPathMatch,
  resolveActiveMenuPath,
} from './menu-path.js';
import { filterLayoutMenus } from './menu-filter.js';
import type { SdLayoutMenu } from './menu.model.js';
import {
  flattenMenuLeaves,
  getMenuStableKey,
  groupMenusBySection,
  resolveMenuKeys,
  resolveMenuTrailing,
  searchAvailableMenuLeaves,
  searchMenuLeaves,
  selectPrimaryMenuGroups,
} from './menu.utils.js';

const page = (title: string, path: string, more: object = {}) =>
  ({ title, path, permission: true, ...more }) as SdLayoutMenu;
const orders = page('Đơn hàng', '/orders', { id: 'orders' });
const exportPage = page('Xuất đơn', '/orders/export');
const sales: SdLayoutMenu = { id: 'sales', title: 'Bán hàng', children: [orders, exportPage] };
const stock: SdLayoutMenu = {
  title: 'Kho',
  children: [page('Tồn kho', '/stock'), { title: 'Kiểm kê', children: [page('Phiếu', '/stock/count')] }],
};
const menus = [sales, stock];

it('matches a page with the closest path, by whole steps', () => {
  expect(isMenuPathMatch('/orders-old', '/orders')).toBe(false);
  expect(isMenuPathMatch('/orders/12', '/orders')).toBe(true);
  expect(isMenuPathMatch('/orders', '')).toBe(false);
  expect(collectMatchedMenuPaths(menus, '/orders/export')).toEqual(['/orders', '/orders/export']);
  expect(resolveActiveMenuPath(menus, '/orders/export')).toBe('/orders/export');
  expect(resolveActiveMenuPath(menus, '/orders/12')).toBe('/orders');
  expect(resolveActiveMenuPath(menus, '/profile')).toBeNull();
  expect(resolveActiveMenuPath(null, '/orders')).toBeNull();
  expect(containsMenuPath(stock, '/stock/count')).toBe(true);
  expect(containsMenuPath(sales, '/stock')).toBe(false);
});

it('names an entry by its id, then its path, then the titles that lead to it', () => {
  expect(getMenuStableKey(orders)).toBe('id:orders');
  expect(getMenuStableKey(exportPage)).toBe('path:/orders/export');
  expect(getMenuStableKey({ title: 'Kiểm kê' }, ['Kho'])).toBe('group:kho/kiem-ke');
  expect(getMenuStableKey({ title: ' ' })).toBe('');
  expect(getMenuStableKey(null)).toBe('');
});

it('finds pages without regard to accents, and leaves out what is coming soon when asked', () => {
  const soon: SdLayoutMenu[] = [
    page('Đơn trả', '/returns', { comingSoon: true }),
    { title: 'Mới', comingSoon: true, children: [page('Đơn nháp', '/drafts')] },
    page('Giao', '/ship', { tooltipTitle: 'Đơn giao trong ngày' }),
  ];
  const names = (found: { title: string }[]) => found.map(({ title }) => title);
  expect(names(searchMenuLeaves([...menus, ...soon], 'don'))).toEqual([
    'Đơn hàng',
    'Xuất đơn',
    'Đơn trả',
    'Đơn nháp',
    'Giao',
  ]);
  expect(names(searchAvailableMenuLeaves([...menus, ...soon], 'DON'))).toEqual([
    'Đơn hàng',
    'Xuất đơn',
    'Giao',
  ]);
  expect(searchMenuLeaves(menus, ' ')).toHaveLength(4);
  expect(flattenMenuLeaves(menus)).toHaveLength(4);
});

it('picks the asked modules in their order and fills up to three', () => {
  const four = ['a', 'b', 'c', 'd'].map((id) => page(id, '/' + id, { id }));
  const ids = (asked?: string[], limit?: number) =>
    selectPrimaryMenuGroups(four, asked, limit).map(({ id }) => id);
  expect(ids(['d', 'x', 'd', 'b'])).toEqual(['d', 'b', 'a']);
  expect(ids()).toEqual(['a', 'b', 'c']);
  expect(ids(['c'], 1)).toEqual(['c']);
  expect(ids(undefined, 9)).toHaveLength(3);
});

it('gives the entries for keys in the order of the keys, without what is gone', () => {
  expect(
    resolveMenuKeys(menus, ['path:/stock', 'id:gone', 'id:orders', 'path:/stock', 'group:kho/kiem-ke']).map(
      ({ title }) => title,
    ),
  ).toEqual(['Tồn kho', 'Đơn hàng', 'Kiểm kê']);
});

it('groups by section and keeps loose entries where they are', () => {
  const at = (title: string, section?: string) => page(title, '/' + title, { section });
  const shape = (items: SdLayoutMenu[]) =>
    groupMenusBySection(items).map(({ section, menus: own }) => [section, ...own.map(({ title }) => title)]);
  expect(shape([at('a'), at('b', 'S'), at('c'), at('d', ' S '), at('e'), at('f', 'T'), at('g')])).toEqual([
    [null, 'a'],
    ['S', 'b', 'd'],
    [null, 'c', 'e'],
    ['T', 'f'],
    [null, 'g'],
  ]);
});

it('draws one thing after a name', () => {
  const of = (more: object) => resolveMenuTrailing(page('a', '/a', more));
  const badge = { value: 3, color: 'primary' };
  const status = { label: 'Đang chạy', tone: 'success', live: true };
  expect(of({ comingSoon: true, badge, status })).toEqual({ kind: 'soon' });
  expect(of({ badge, status })).toEqual({ kind: 'badge', value: 3, color: 'primary', type: 'solid' });
  expect(of({ badge: { value: 'New', type: 'round' } })).toEqual({
    kind: 'badge',
    value: 'New',
    color: 'secondary',
    type: 'round',
  });
  expect(of({ badge: { value: 0 } })).toEqual({ kind: 'count', value: 0 });
  expect(of({ badge: { value: 4, color: 'pink', type: 'tag' } })).toEqual({ kind: 'count', value: 4 });
  expect(of({ badge: { value: ' ' }, status })).toEqual({ kind: 'status', ...status });
  expect(of({ badge: { value: NaN }, status: { label: ' ', tone: 'error' } })).toBeNull();
});

it('leaves out what the user may not see, and groups that become empty', () => {
  const has = vi.fn((code: unknown, key?: string) => code === 'A' && key === undefined);
  const shown = filterLayoutMenus(
    [
      page('code', '/1', { permission: 'A' }),
      page('other code', '/2', { permission: 'B' }),
      page('other source', '/3', { permission: 'A', permissionKey: 'x' }),
      page('several', '/4', { permission: ['A', 'B'] }),
      page('function', '/5', { permission: () => true }),
      page('refused', '/6', { permission: () => false }),
      page('off', '/7', { permission: false }),
      {
        title: 'group',
        children: [page('inside', '/8', { permission: 'A' }), page('no', '/9', { permission: 'B' })],
      },
      { title: 'empty', children: [page('no', '/10', { permission: false })] },
      { title: 'without entries', children: [] },
      { title: 'a note' },
    ],
    has,
  );
  expect(shown.map(({ title }) => title)).toEqual(['code', 'function', 'group', 'a note']);
  expect(shown[2]).toMatchObject({ children: [{ title: 'inside' }] });
  expect(has).toHaveBeenCalledWith(['A', 'B'], undefined);
});

it('leaves out an unsafe address and a page that forgot its permission', () => {
  const titles = (...items: object[]) =>
    filterLayoutMenus(items as SdLayoutMenu[], () => true).map(({ title }) => title);
  expect(
    titles(
      page('inside', '/a?b=1'),
      page('outside', 'https://example.com'),
      page('script', 'javascript:alert(1)//http'),
      page('data', 'data:text/html,http'),
      page('nowhere', ''),
      { title: 'mistyped', path: '/a', permision: true },
      { title: 'undefined', path: '/a', permission: undefined },
      { title: 'group', children: [page('script', 'javascript:0')] },
      null as unknown as object,
    ),
  ).toEqual(['inside', 'outside']);
});

it('gives every entry an id that stays the same', () => {
  const [own, made, bare] = filterLayoutMenus([orders, exportPage, { children: [orders] }], () => true);
  expect(own!.id).toBe('orders');
  expect(made!.id).toBe(Utilities.hash({ title: 'Xuất đơn', path: '/orders/export', permission: true }));
  expect(bare!.id).toBe('menu-2');
  expect(filterLayoutMenus([orders, exportPage], () => true)[1]!.id).toBe(made!.id);
});
