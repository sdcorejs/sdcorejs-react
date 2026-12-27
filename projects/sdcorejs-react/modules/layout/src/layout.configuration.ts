// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/configurations), MIT.
import type { MaybeAsync, SubscribableLike } from '@sdcorejs/utils/models';
import type { SdValueObserver } from '../../../services/subscription.js';
import type { SdLayoutContextRuntime } from './context/context.runtime.js';

export type SdLayoutAccountAction = () => void | Promise<void>;

/** The number beside "Notifications" in the account menu, and what the entry does. */
export interface SdLayoutNotificationConfiguration {
  /** A number, or a source that sends new ones. */
  readonly count: number | SdValueObserver<number> | SubscribableLike<number>;
  readonly action: SdLayoutAccountAction;
}

/** Role below the e-mail of the user. */
export interface SdLayoutUserRole {
  readonly text: string;
  /** Name of an icon, as in `SdIcon`. */
  readonly icon?: string;
  /** CSS color */
  readonly color?: string;
}

export interface SdLayoutUserInfo {
  readonly username?: string;
  readonly email?: string;
  /** Shown first. Without it the layout shows `username`, then `email`. */
  readonly fullName?: string;
  /** Address of a picture. Without one the avatar shows initials. */
  readonly avatar?: string;
  readonly role?: SdLayoutUserRole;
}

/** What the user works in, such as a store or a company. */
export interface SdLayoutContext {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  /** Address of a picture. The first letter of `title` stands in for it. */
  readonly avatar?: string;
}

/**
 * The switch between contexts in the sidebar. The application gives the items. The layout remembers the choice and loads
 * the page again after a change. Read the choice with `service.context.getCurrentContext()`.
 */
export interface SdLayoutContextConfiguration {
  /** What kind of context it is. @defaultValue "Context" in the language of the user */
  readonly label?: string;
  /** An empty list hides the switch. */
  readonly items: readonly SdLayoutContext[];
  /** @defaultValue true with more than 7 items */
  readonly searchable?: boolean;
}

export interface SidebarConfigurationBase {
  /** Version 1: color of the open module and page. The other versions take their colors from the theme. */
  readonly brandColor?: string;
  /** Version 1: color behind them. */
  readonly brandLightColor?: string;
  readonly logoUrl?: string;
  /** Name of the application. @defaultValue 'Back Office' */
  readonly defaultTitle?: string;
  /** Let the user pin pages. @defaultValue disabled in version 1, enabled in the others */
  readonly pin?: { readonly enabled?: boolean };
  readonly context?: SdLayoutContextConfiguration;
}

/** Rail of modules with a panel beside it. */
export interface SidebarConfigurationV1 extends SidebarConfigurationBase {
  readonly version: 1;
}

/** Rail with names. The entries of a module open over the page. */
export interface SidebarConfigurationV2 extends SidebarConfigurationBase {
  readonly version: 2;
  /** `hover-lock` opens a module on hover, and a click keeps it open. @defaultValue 'click' */
  readonly interaction?: 'click' | 'hover-lock';
  /** Up to three modules for the bar of a phone. The rest is under "More". */
  readonly primaryMenuIds?: readonly string[];
}

/** One column with pinned pages, recent pages and the menu. It folds to a rail. */
export interface SidebarConfigurationV3 extends SidebarConfigurationBase {
  readonly version: 3;
  /** Counts until the user folds or opens the sidebar. @defaultValue false */
  readonly defaultCollapsed?: boolean;
  readonly recent?: {
    /** @defaultValue true */
    readonly enabled?: boolean;
    /** @defaultValue 5 */
    readonly maxItems?: number;
  };
}

/** Version 3 with sections, badges, a search with results and colors from the theme. */
export interface SidebarConfigurationV4 extends Omit<SidebarConfigurationV3, 'version'> {
  readonly version: 4;
  /** Shape of the row under the pointer and the active one. @defaultValue 'pill' */
  readonly itemShape?: 'pill' | 'soft';
  /** Height of the rows: 36 and 32 pixels, or 40 and 34. @defaultValue 'compact' */
  readonly density?: 'compact' | 'comfortable';
  /** What a click on a group of the rail does. @defaultValue 'flyout' */
  readonly collapsedGroup?: 'flyout' | 'expand';
  /** `bottomBar`: up to four ids of the menu for a bar at the bottom of a phone. */
  readonly mobile?: { readonly bottomBar?: readonly string[] };
}

export type ISdSidebarConfiguration =
  SidebarConfigurationV1 | SidebarConfigurationV2 | SidebarConfigurationV3 | SidebarConfigurationV4;

/** Whose pins and choices the browser keeps. A function is asked again each time. */
export type SdLayoutStorageNamespace = string | (() => string | null | undefined);

export interface ISdLayoutConfiguration {
  /** Where the pages "not found" and "no access" lead, and where the start page goes on to. @defaultValue '/' */
  readonly homeUrl?: string;
  /** Below this width the layout changes to its phone form. @defaultValue 1024 */
  readonly mobileBreakpoint?: number;
  readonly sidebar: ISdSidebarConfiguration | (() => MaybeAsync<ISdSidebarConfiguration>);
  readonly userInfo: SdLayoutUserInfo | (() => MaybeAsync<SdLayoutUserInfo>);
  readonly signout: SdLayoutAccountAction;
  /** The account menu shows an entry for each of these that is given. */
  readonly changePassword?: SdLayoutAccountAction;
  readonly updateProfile?: SdLayoutAccountAction;
  readonly setting?: SdLayoutAccountAction;
  readonly notification?: SdLayoutNotificationConfiguration;
  /**
   * Keep pins, recent pages and the context apart for each user of this browser, for example
   * `() => auth.authInfo.value?.id`. Without it the next user sees those of the last one, unless the sign-out calls
   * `service.storage.clear()`.
   */
  readonly storageNamespace?: SdLayoutStorageNamespace;
  /** How the change of a context loads the page again. For tests and demos. @defaultValue the browser */
  readonly contextRuntime?: SdLayoutContextRuntime;
}

export const DEFAULT_LAYOUT_MOBILE_BREAKPOINT = 1024;

const positive = (value: number | undefined, otherwise: number) =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : otherwise;

export const normalizeLayoutMobileBreakpoint = (value: number | undefined): number =>
  positive(value, DEFAULT_LAYOUT_MOBILE_BREAKPOINT);

/** Version 4 with every default filled in. */
export interface ResolvedSidebarV4 extends SidebarConfigurationV4 {
  readonly defaultCollapsed: boolean;
  readonly itemShape: 'pill' | 'soft';
  readonly density: 'compact' | 'comfortable';
  readonly collapsedGroup: 'flyout' | 'expand';
  readonly bottomBar: readonly string[];
}
export interface ResolvedRecent {
  readonly enabled: boolean;
  readonly maxItems: number;
}

export const resolveRecent = (recent: SidebarConfigurationV3['recent']): ResolvedRecent => ({
  enabled: recent?.enabled ?? true,
  maxItems: positive(recent?.maxItems, 5),
});

const unique = (ids: unknown, limit: number) =>
  [...new Set((Array.isArray(ids) ? ids : []).filter((id) => typeof id === 'string' && !!id.trim()))].slice(
    0,
    limit,
  ) as string[];

export const resolvePrimaryIds = (sidebar: SidebarConfigurationV2) => unique(sidebar.primaryMenuIds, 3);

export function resolveSidebarV4(sidebar: SidebarConfigurationV4): ResolvedSidebarV4 {
  const ids = sidebar.mobile?.bottomBar;
  return {
    ...sidebar,
    // An application can take these values from a server.
    defaultCollapsed: sidebar.defaultCollapsed ?? false,
    itemShape: sidebar.itemShape === 'soft' ? 'soft' : 'pill',
    density: sidebar.density === 'comfortable' ? 'comfortable' : 'compact',
    collapsedGroup: sidebar.collapsedGroup === 'expand' ? 'expand' : 'flyout',
    bottomBar: unique(
      Array.isArray(ids) ? ids.map((id) => (typeof id === 'string' ? id.trim() : id)) : [],
      4,
    ),
  };
}
