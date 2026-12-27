import { StringUtilities } from '@sdcorejs/utils/fns';
import { childrenOf, containsMenuPath, resolveActiveMenuPath } from './menu-path.js';
import type { SdLayoutMenu, SdLayoutRootMenu } from './menu.model.js';
import { getMenuStableKey, isLeaf, searchAvailableMenuLeaves, titleOf } from './menu.utils.js';

/** One row of a menu. */
export interface MenuNode {
  readonly menu: SdLayoutMenu;
  readonly key: string;
  readonly title: string;
  readonly depth: number;
  readonly group: boolean;
  readonly open: boolean;
  /** The page of this entry is open. */
  readonly active: boolean;
  /** A group around the open page. */
  readonly contains: boolean;
}

/** The rows of a menu from top to bottom, without what is inside closed groups. */
export function menuNodes(
  menus: readonly SdLayoutMenu[],
  activePath: string | null,
  isOpen: (key: string, menu: SdLayoutMenu) => boolean = () => true,
  depth = 0,
  ancestors: readonly string[] = [],
): MenuNode[] {
  return menus.flatMap((menu) => {
    const key = getMenuStableKey(menu, ancestors);
    if (!key) return [];
    const children = childrenOf(menu);
    const group = children.length > 0;
    const open = group && isOpen(key, menu);
    const node: MenuNode = {
      menu,
      key,
      title: titleOf(menu),
      depth,
      group,
      open,
      active: !!activePath && isLeaf(menu) && menu.path === activePath,
      contains: group && !!activePath && containsMenuPath(menu, activePath),
    };
    if (!open) return [node];
    return [node, ...menuNodes(children, activePath, isOpen, depth + 1, [...ancestors, menu.title ?? key])];
  });
}

/** Which groups are closed. The state lives as long as the sidebar. */
export interface ClosedGroups {
  readonly closed: ReadonlySet<string>;
  /** Groups that were there before. `defaultCollapsed` counts only for new ones. */
  readonly seen: ReadonlySet<string>;
  /** Groups around the open page. */
  readonly active: ReadonlySet<string>;
  readonly path: string | undefined;
}
export const NO_GROUPS: ClosedGroups = {
  closed: new Set(),
  seen: new Set(),
  active: new Set(),
  path: undefined,
};

/** How a group appears for the first time. `menu` follows its `defaultCollapsed`. */
export type GroupStart = 'open' | 'closed' | 'menu';
const startsClosed = (menu: SdLayoutMenu) => 'defaultCollapsed' in menu && menu.defaultCollapsed === true;

/**
 * Open the groups around a new page. The user can close them again: with the same page, a new array of menus opens only
 * groups that did not hold the page before.
 */
export function followPage(
  state: ClosedGroups,
  menus: readonly SdLayoutMenu[],
  path: string,
  start: GroupStart = 'open',
): ClosedGroups {
  const groups = menuNodes(menus, resolveActiveMenuPath(menus, path)).filter(({ group }) => group);
  const active = new Set(groups.filter(({ contains }) => contains).map(({ key }) => key));
  const closed = new Set(state.closed);
  for (const { key, menu } of groups)
    if (!state.seen.has(key) && (start === 'closed' || (start === 'menu' && startsClosed(menu))))
      closed.add(key);
  for (const key of active) if (path !== state.path || !state.active.has(key)) closed.delete(key);
  return { closed, active, path, seen: new Set([...state.seen, ...groups.map(({ key }) => key)]) };
}

/** Title without accents and capitals, path, or the first letters of the words, as "dh" for "Đơn hàng". */
function matches(menu: SdLayoutMenu, text: string) {
  const title = StringUtilities.changeAliasLowerCase(titleOf(menu));
  if (title.includes(text)) return true;
  if (isLeaf(menu) && menu.path.toLowerCase().includes(text)) return true;
  let found = 0;
  for (const word of title.split(' ').filter(Boolean)) if (word[0] === text[found]) found++;
  return found === text.length;
}
/** The menu with only the entries that match, inside their groups. A group that matches keeps all of its entries. */
export function filterMenuTree(menus: readonly SdLayoutMenu[], query: string): readonly SdLayoutMenu[] {
  const text = StringUtilities.changeAliasLowerCase(query).trim();
  if (text.length < 2) return menus;
  return menus.flatMap((menu): SdLayoutMenu[] => {
    if (matches(menu, text)) return [menu];
    const children = filterMenuTree(childrenOf(menu), query);
    return children.length ? [{ ...menu, children } as SdLayoutMenu] : [];
  });
}
export const countMenus = (menus: readonly SdLayoutMenu[]): number =>
  menus.reduce((total, menu) => total + 1 + countMenus(childrenOf(menu)), 0);

/** The entry of the first level that holds the page. */
export function groupOfPage(menus: readonly SdLayoutMenu[], path: string): SdLayoutMenu | undefined {
  const active = resolveActiveMenuPath(menus, path);
  return active ? menus.find((menu) => containsMenuPath(menu, active)) : undefined;
}

/** The first entry with this id, at any depth, and the groups around it from the outside in. */
export function findMenu(
  menus: readonly SdLayoutMenu[],
  id: string,
  activePath: string | null,
): { readonly node: MenuNode; readonly groups: readonly string[] } | undefined {
  const nodes = menuNodes(menus, activePath);
  const at = nodes.findIndex(({ menu }) => menu.id?.trim() === id);
  const node = nodes[at];
  if (!node) return undefined;
  const groups: string[] = [];
  let { depth } = node;
  for (const row of nodes.slice(0, at).reverse())
    if (row.depth < depth) {
      groups.unshift(row.key);
      depth = row.depth;
    }
  return { node, groups };
}

export interface MenuSearchResult {
  readonly key: string;
  readonly menu: SdLayoutRootMenu;
  /** The groups around the entry, else its section. */
  readonly path: string;
}
/** The groups around every entry, as "Stock / Reports". An entry of the first level has its section. */
export function parentPaths(menus: readonly SdLayoutMenu[]): ReadonlyMap<string, string> {
  const paths = new Map<string, string>();
  const visit = (items: readonly SdLayoutMenu[], parents: readonly string[], section: string) => {
    for (const menu of items) {
      const key = getMenuStableKey(menu);
      if (key && !paths.has(key)) paths.set(key, parents.length ? parents.join(' / ') : section);
      visit(childrenOf(menu), [...parents, titleOf(menu).trim()].filter(Boolean), section);
    }
  };
  for (const menu of menus) visit([menu], [], menu.section?.trim() ?? '');
  return paths;
}

/** Entries that match, each with the groups around it. Without those that are coming soon. */
export function searchMenus(menus: readonly SdLayoutMenu[], query: string): MenuSearchResult[] {
  if (!query.trim()) return [];
  const paths = parentPaths(menus);
  return searchAvailableMenuLeaves(menus, query).map((menu) => {
    const key = getMenuStableKey(menu);
    return { key, menu, path: paths.get(key) ?? '' };
  });
}

/** The address of an entry with its query. */
export function menuUrl({ path, queryParams }: SdLayoutRootMenu): string {
  const address = path.trim();
  if (!queryParams) return address;
  const [head = '', fragment] = address.split(/#(.*)/s);
  const [page = '', query] = head.split(/\?(.*)/s);
  const params = new URLSearchParams(query);
  for (const [name, value] of Object.entries(queryParams))
    for (const one of Array.isArray(value) ? (value as unknown[]) : [value])
      if (one !== undefined && one !== null) params.append(name, String(one as string));
  const text = params.toString();
  return page + (text && '?' + text) + (fragment === undefined ? '' : '#' + fragment);
}
