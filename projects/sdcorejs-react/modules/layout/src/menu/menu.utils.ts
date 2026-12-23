// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/services/menu), MIT.
import { StringUtilities } from '@sdcorejs/utils/fns';
import type { Color } from '@sdcorejs/utils/models';
import { childrenOf } from './menu-path.js';
import type {
  SdLayoutMenu,
  SdLayoutMenuBadgeType,
  SdLayoutMenuStatus,
  SdLayoutRootMenu,
} from './menu.model.js';

/** Entries of the first level with the same `section`. */
export interface SdLayoutMenuSectionGroup {
  /** Null for entries without a section. They have no heading. */
  readonly section: string | null;
  readonly menus: SdLayoutMenu[];
}

/** What version 4 draws after the name of an entry. */
export type SdLayoutMenuTrailing =
  | { readonly kind: 'soon' }
  | { readonly kind: 'count'; readonly value: number | string }
  | {
      readonly kind: 'badge';
      readonly value: number | string;
      readonly color: Color;
      readonly type: SdLayoutMenuBadgeType;
    }
  | {
      readonly kind: 'status';
      readonly label: string;
      readonly tone: SdLayoutMenuStatus['tone'];
      readonly live: boolean;
    };

const present = (menu: unknown): menu is SdLayoutMenu => !!menu && typeof menu === 'object';
const filled = (value: unknown): value is string => typeof value === 'string' && !!value.trim();
export const titleOf = (menu: SdLayoutMenu) => menu.title ?? menu.tooltipTitle ?? '';
export const isLeaf = (menu: SdLayoutMenu | null | undefined): menu is SdLayoutRootMenu =>
  present(menu) && 'path' in menu && typeof menu.path === 'string' && !!menu.path;

/** Name under which the layout remembers an entry: its `id`, else its path, else the titles that lead to it. */
export function getMenuStableKey(
  menu: SdLayoutMenu | null | undefined,
  ancestors: readonly string[] = [],
): string {
  if (!present(menu)) return '';
  if (filled(menu.id)) return 'id:' + menu.id.trim();
  if ('path' in menu && filled(menu.path)) return 'path:' + menu.path.trim();
  const names = [...ancestors, typeof menu.title === 'string' ? menu.title : '']
    .map((name) => StringUtilities.changeAliasLowerCase(name).trim().replace(/\s+/g, '-'))
    .filter(Boolean);
  return names.length ? 'group:' + names.join('/') : '';
}

function visitMenus(
  menus: readonly SdLayoutMenu[] | undefined,
  ancestors: readonly string[],
  visit: (menu: SdLayoutMenu, ancestors: readonly string[]) => void,
) {
  for (const menu of menus ?? []) {
    if (!present(menu)) continue;
    visit(menu, ancestors);
    const title = filled(menu.title) ? menu.title.trim() : getMenuStableKey(menu, ancestors);
    visitMenus(childrenOf(menu), title ? [...ancestors, title] : ancestors, visit);
  }
}

/** Every page of the menu, without the groups around it. */
export function flattenMenuLeaves(menus: readonly SdLayoutMenu[]): SdLayoutRootMenu[] {
  const leaves: SdLayoutRootMenu[] = [];
  visitMenus(menus, [], (menu) => {
    if (isLeaf(menu)) leaves.push(menu);
  });
  return leaves;
}

function matching(leaves: SdLayoutRootMenu[], query: string) {
  const text = query?.trim();
  if (!text) return leaves;
  return leaves.filter((menu) =>
    [menu.title, menu.tooltipTitle].some((name) => name && StringUtilities.aliasIncludes(name, text)),
  );
}
/** Pages whose name holds the text. Accents and capitals make no difference. */
export const searchMenuLeaves = (menus: readonly SdLayoutMenu[], query: string): SdLayoutRootMenu[] =>
  matching(flattenMenuLeaves(menus), query);

/** The same without what is coming soon. */
export function searchAvailableMenuLeaves(menus: readonly SdLayoutMenu[], query: string): SdLayoutRootMenu[] {
  const available = (items: readonly SdLayoutMenu[]): SdLayoutRootMenu[] =>
    (items ?? []).flatMap((menu) => {
      if (!present(menu) || menu.comingSoon === true) return [];
      return [...(isLeaf(menu) ? [menu] : []), ...available(childrenOf(menu))];
    });
  return matching(available(menus), query);
}

/** The asked entries of the first level in their order, then others until there are enough, at most three. */
export function selectPrimaryMenuGroups(
  menus: readonly SdLayoutMenu[],
  requestedIds: readonly string[] | undefined,
  maximum = 3,
): SdLayoutMenu[] {
  const limit = Number.isFinite(maximum) && maximum > 0 ? Math.min(3, Math.floor(maximum)) : 3;
  const asked = (requestedIds ?? []).flatMap((id) => menus.filter((menu) => menu.id === id));
  const selected = new Map<string, SdLayoutMenu>();
  for (const menu of [...asked, ...menus]) {
    const key = getMenuStableKey(menu);
    if (key && !selected.has(key)) selected.set(key, menu);
  }
  return [...selected.values()].slice(0, limit);
}

/** The entries that these keys stand for, in the order of the keys. A key without an entry is left out. */
export function resolveMenuKeys(menus: readonly SdLayoutMenu[], keys: readonly string[]): SdLayoutMenu[] {
  const known = new Map<string, SdLayoutMenu>();
  visitMenus(menus, [], (menu, ancestors) => {
    const key = getMenuStableKey(menu, ancestors);
    if (key && !known.has(key)) known.set(key, menu);
  });
  return [...new Set(keys)].flatMap((key) => known.get(key) ?? []);
}

/**
 * Entries of the first level by section, in the order the sections appear. Entries without one stay where they are: they
 * join the group before them only when that has no section either.
 */
export function groupMenusBySection(menus: readonly SdLayoutMenu[]): SdLayoutMenuSectionGroup[] {
  const groups: SdLayoutMenuSectionGroup[] = [];
  for (const menu of menus ?? []) {
    if (!present(menu)) continue;
    const section = filled(menu.section) ? menu.section.trim() : null;
    const last = groups[groups.length - 1];
    const group = section
      ? groups.find((other) => other.section === section)
      : last?.section === null
        ? last
        : undefined;
    if (group) group.menus.push(menu);
    else groups.push({ section, menus: [menu] });
  }
  return groups;
}

const COLORS: readonly string[] = ['primary', 'secondary', 'info', 'success', 'warning', 'error'];

/** The one thing that version 4 draws after a name: "coming soon", else the badge, else the status. */
export function resolveMenuTrailing(menu: SdLayoutMenu | null | undefined): SdLayoutMenuTrailing | null {
  if (!present(menu)) return null;
  if (menu.comingSoon === true) return { kind: 'soon' };
  const { badge, status } = menu;
  const value = badge?.value;
  if (typeof value === 'number' ? Number.isFinite(value) : filled(value)) {
    // A menu can come from a server. Values that no badge knows are ignored.
    const color = COLORS.includes(badge?.color as string) ? badge!.color : undefined;
    const type = badge?.type === 'solid' || badge?.type === 'round' ? badge.type : undefined;
    if (!color && !type) return { kind: 'count', value: value! };
    return { kind: 'badge', value: value!, color: color ?? 'secondary', type: type ?? 'solid' };
  }
  if (!filled(status?.label)) return null;
  return { kind: 'status', label: status!.label, tone: status!.tone, live: status!.live === true };
}
