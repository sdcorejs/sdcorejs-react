// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/services/menu), MIT.
import type { Color } from '@sdcorejs/utils/models';

/** One entry of the menu: a page, or a group of entries. */
export type SdLayoutMenu = SdLayoutRootMenu | SdLayoutChildrenMenu;

/**
 * Where version 4 draws an entry of the first level. `bottom` puts it in a block above the account, outside the part that
 * scrolls. The block scrolls on its own once it takes 40% of the menu. Nested entries and versions 1 to 3 ignore it.
 */
export type SdLayoutMenuPlacement = 'bottom';

/** Look of a badge, as in `SdBadge`: filled with the color, or its light tone. */
export type SdLayoutMenuBadgeType = 'solid' | 'round';

/**
 * How much work waits on the page, such as 3 approvals. With a `color` or a `type` it is a pill, also on the narrow rail
 * and in the bottom bar of a phone, and screen readers say "3 pending". Without both it is a plain number.
 */
export interface SdLayoutMenuBadge {
  readonly value: number | string;
  /** @defaultValue 'secondary' when only `type` is given */
  readonly color?: Color;
  /** @defaultValue 'solid' when only `color` is given */
  readonly type?: SdLayoutMenuBadgeType;
}

/** State of a system, such as "1 running" or "Connected". It asks for no work. */
export interface SdLayoutMenuStatus {
  readonly label: string;
  readonly tone: 'success' | 'warning' | 'error';
  /** Draw a ring around the dot, and show the dot on the narrow rail. */
  readonly live?: boolean;
}

interface MenuBase {
  /** Name it. Pins, recent pages and the open groups are kept under it. @defaultValue made from title and path */
  readonly id?: string;
  /** Name of an icon, as in `SdIcon`. */
  readonly icon?: string;
  /** Address of a picture that replaces the icon. */
  readonly iconUrl?: string;
  /** Longer name for the narrow rail. The search looks in it too. */
  readonly tooltipTitle?: string;
  readonly level?: number;
  /** Version 4: heading above the entries of the first level with the same section. */
  readonly section?: string;
  /** Version 4 */
  readonly badge?: SdLayoutMenuBadge;
  /** Version 4 */
  readonly status?: SdLayoutMenuStatus;
  /** Version 4: show the entry, but do not open it. The search leaves it out. */
  readonly comingSoon?: boolean;
  readonly placement?: SdLayoutMenuPlacement;
}

/** An entry that opens a page. */
export interface SdLayoutRootMenu extends MenuBase {
  readonly title: string;
  /** Address in the application, or an `http(s)` address, which opens in a new tab. */
  readonly path: string;
  readonly queryParams?: Readonly<Record<string, unknown>>;
  /**
   * Who sees the entry: a code or several for `SdPermissionProvider`, `true` for everyone, or a function. An entry
   * without this field is left out.
   */
  readonly permission: string | readonly string[] | boolean | (() => boolean);
  /** The source that `permission` belongs to, for an application with several. */
  readonly permissionKey?: string;
}

/** A group. It disappears when the user may see none of its entries. */
export interface SdLayoutChildrenMenu extends MenuBase {
  readonly title?: string;
  /** An entry with an address is a page, and a page needs a `permission`. */
  readonly path?: undefined;
  readonly children?: readonly SdLayoutMenu[];
  /**
   * Version 4: start closed, unless the page is inside. It counts when the group appears for the first time.
   * @defaultValue false
   */
  readonly defaultCollapsed?: boolean;
}
