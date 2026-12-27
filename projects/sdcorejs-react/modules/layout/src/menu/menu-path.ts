// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/utils), MIT.
import type { SdLayoutMenu } from './menu.model.js';

/** Ends with a slash, so `/orders` does not match `/orders-old`. */
export const normalizeMenuPath = (path: string): string => (path.endsWith('/') ? path : path + '/');

/** Whether a page belongs to a path: the same one, or below it. */
export function isMenuPathMatch(routePath: string, path: string): boolean {
  if (!routePath || !path) return false;
  return routePath === path || normalizeMenuPath(routePath).startsWith(normalizeMenuPath(path));
}

const pathOf = (menu: SdLayoutMenu) => ('path' in menu && typeof menu.path === 'string' ? menu.path : '');
export const childrenOf = (menu: SdLayoutMenu): readonly SdLayoutMenu[] =>
  'children' in menu && Array.isArray(menu.children) ? menu.children : [];
export const isGroup = (menu: SdLayoutMenu) => childrenOf(menu).length > 0;

/** Every path of the menu that the page belongs to. */
export function collectMatchedMenuPaths(
  menus: readonly SdLayoutMenu[] | null | undefined,
  routePath: string,
): string[] {
  return (menus ?? []).flatMap((menu) => {
    const path = pathOf(menu);
    return [
      ...(isMenuPathMatch(routePath, path) ? [path] : []),
      ...collectMatchedMenuPaths(childrenOf(menu), routePath),
    ];
  });
}

/** The closest of them. On `/orders/export` the entry `/orders/export` is active and `/orders` is not. */
export function resolveActiveMenuPath(
  menus: readonly SdLayoutMenu[] | null | undefined,
  routePath: string,
): string | null {
  const [first, ...rest] = collectMatchedMenuPaths(menus, routePath);
  if (first === undefined) return null;
  return rest.reduce(
    (best, path) => (normalizeMenuPath(path).length > normalizeMenuPath(best).length ? path : best),
    first,
  );
}

/** Whether the entry has this path, or one of its entries at any level. */
export const containsMenuPath = (menu: SdLayoutMenu, path: string): boolean =>
  pathOf(menu) === path || childrenOf(menu).some((child) => containsMenuPath(child, path));
