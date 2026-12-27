// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/pipes/menu.pipe.ts), MIT.
import { Utilities } from '@sdcorejs/utils/fns';
import type { SdPermissionInput } from '../../../permission/index.js';
import { sdIsExternalHttpUrl, sdParseUrl } from '../../../../utilities/extensions/src/url-safety.js';
import type { SdLayoutMenu, SdLayoutRootMenu } from './menu.model.js';

/** Asks for the codes of the user. `hasPermission` of `useSdPermission` fits. */
export type SdLayoutHasPermission = (permission: SdPermissionInput, key?: string) => boolean;

const KEYS = [
  'title',
  'path',
  'permission',
  'permissionKey',
  'queryParams',
  'icon',
  'level',
  'tooltipTitle',
] as const;

function idOf(menu: SdLayoutMenu, place: string) {
  if (typeof menu.id === 'string' && menu.id.trim()) return menu.id.trim();
  const known = KEYS.flatMap((key) => {
    const value = (menu as Partial<Record<(typeof KEYS)[number], unknown>>)[key];
    return value === undefined || value === null ? [] : [[key, value] as const];
  });
  // Pins and recent pages are kept under this id. It stays the one that Angular makes.
  return known.length ? Utilities.hash(Object.fromEntries(known)) : 'menu' + place;
}

/** `javascript:`, `data:` and the like reach neither a link nor a window. */
const isSafePath = (path: string) => !sdParseUrl(path) || sdIsExternalHttpUrl(path);

function mayOpen({ path, permission, permissionKey }: SdLayoutRootMenu, has: SdLayoutHasPermission) {
  if (!path || !isSafePath(path)) return false;
  if (typeof permission === 'function') return permission() === true;
  if (typeof permission === 'string' || Array.isArray(permission))
    return has(permission as SdPermissionInput, permissionKey);
  // Also for a mistyped name of the field: a page that nobody is known to be allowed to see stays out.
  return permission === true;
}

/**
 * What the user may see. Pages without permission go, then groups without pages. Every entry gets an `id`. An entry with
 * an unsafe address, or without `permission`, is left out.
 */
export function filterLayoutMenus(
  menus: readonly SdLayoutMenu[] | null | undefined,
  hasPermission: SdLayoutHasPermission,
  place = '',
): SdLayoutMenu[] {
  return (menus ?? []).flatMap((menu, index): SdLayoutMenu[] => {
    if (!menu || typeof menu !== 'object') return [];
    const own = `${place}-${index}`;
    const id = idOf(menu, own);
    if ('children' in menu) {
      const children = filterLayoutMenus(menu.children, hasPermission, own);
      return children.length ? [{ ...menu, children, id }] : [];
    }
    if ('path' in menu || 'permission' in menu)
      return mayOpen(menu as SdLayoutRootMenu, hasPermission) ? [{ ...menu, id }] : [];
    return [{ ...menu, id }];
  });
}
