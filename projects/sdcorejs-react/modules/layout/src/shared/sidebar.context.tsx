import {
  createContext,
  use,
  useMemo,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { useCreateHref, useNavigation } from '../../../../core/navigation.js';
import { linkKind, plainClick } from '../../../../directives/src/href.js';
import { sdOpenExternal } from '../../../../utilities/extensions/src/url-safety.js';
import {
  resolveRecent,
  type ISdSidebarConfiguration,
  type ResolvedRecent,
  type SdLayoutContextConfiguration,
  type SdLayoutUserInfo,
} from '../layout.configuration.js';
import { useLayoutService, useNavigationState } from '../layout.provider.js';
import { followPage, menuUrl, NO_GROUPS, type GroupStart } from '../menu/menu-nodes.js';
import type { SdLayoutMenu, SdLayoutRootMenu } from '../menu/menu.model.js';
import { isLeaf, resolveMenuKeys } from '../menu/menu.utils.js';
import type { SdLayoutNavigationState } from '../navigation-state.service.js';

/** What every sidebar knows. */
export interface Sidebar {
  readonly version: ISdSidebarConfiguration['version'];
  /** What the user may see. */
  readonly menus: readonly SdLayoutMenu[];
  /** The address of the page: with everything, and without query and fragment. */
  readonly url: string;
  readonly path: string;
  readonly userInfo: SdLayoutUserInfo;
  readonly appTitle: string;
  readonly homeUrl: string;
  readonly context: SdLayoutContextConfiguration | undefined;
  /** Place after the page, for a bar at the bottom of a phone. */
  readonly end: HTMLElement | null;
  readonly state: SdLayoutNavigationState;
  readonly pinned: readonly SdLayoutRootMenu[];
  readonly recent: readonly SdLayoutRootMenu[];
  readonly pinnedKeys: ReadonlySet<string>;
  togglePinned(menu: SdLayoutMenu): void;
  /**
   * Go to the page of an entry. An address outside the application opens in a new tab. True when the page here stays: it
   * is the open one, or the new one has its own tab.
   */
  go(menu: SdLayoutRootMenu): boolean;
  /** Remember that the user opened an entry. */
  record(menu: SdLayoutRootMenu): void;
}
const SidebarContext = createContext<Sidebar | null>(null);

export function useSidebar(): Sidebar {
  const sidebar = use(SidebarContext);
  if (!sidebar) throw new Error('This part belongs inside SdLayout');
  return sidebar;
}

const recentOf = (sidebar: ISdSidebarConfiguration): ResolvedRecent => {
  if (sidebar.version === 3 || sidebar.version === 4) return resolveRecent(sidebar.recent);
  // Version 2 shows none, but keeps them for the version that comes after it.
  return { enabled: sidebar.version === 2, maxItems: 5 };
};

export interface SidebarProviderProps {
  menus: readonly SdLayoutMenu[];
  userInfo: SdLayoutUserInfo;
  sidebar: ISdSidebarConfiguration;
  end: HTMLElement | null;
  children: ReactNode;
}
export function SidebarProvider({ menus, userInfo, sidebar, end, children }: SidebarProviderProps) {
  const { navigation, homeUrl } = useLayoutService();
  const { url, navigate } = useNavigation();
  const createHref = useCreateHref();
  const state = useNavigationState();
  const value = useMemo<Sidebar>(() => {
    const recent = recentOf(sidebar);
    const leaves = (keys: readonly string[]) => resolveMenuKeys(menus, keys).filter(isLeaf);
    const path = url.split(/[?#]/, 1)[0]!;
    const record = (menu: SdLayoutRootMenu) => navigation.recordRecent(menu, menus, recent);
    return {
      version: sidebar.version,
      menus,
      url,
      path,
      userInfo,
      appTitle: sidebar.defaultTitle?.trim() || 'Back Office',
      homeUrl,
      context: sidebar.context,
      end,
      state,
      pinned: leaves(state.pinnedKeys),
      recent: recent.enabled ? leaves(state.recentKeys).slice(0, recent.maxItems) : [],
      pinnedKeys: new Set(state.pinnedKeys),
      togglePinned: (menu) => navigation.togglePinned(menu),
      record,
      go(menu) {
        record(menu);
        const address = menuUrl(menu);
        const kind = linkKind(address);
        if (kind === 'external') sdOpenExternal(address);
        // The tab router brings the tab of the page to the front.
        else if (kind === 'internal' && navigate) navigate(address, { state: { switchTab: true } });
        else if (kind) window.location.assign(kind === 'internal' ? createHref(address) : address);
        return kind === 'external' || address.split(/[?#]/, 1)[0] === path;
      },
    };
  }, [menus, url, userInfo, sidebar, end, homeUrl, state, navigation, navigate, createHref]);
  return <SidebarContext value={value}>{children}</SidebarContext>;
}

export interface MenuLinkProps {
  menu: SdLayoutRootMenu;
  className: string;
  /** The page is open. */
  active?: boolean;
  /** The user chose the entry, but the page here stays: it is the open one, or the new one has its own tab. */
  onStay?: () => void;
  children: ReactNode;
  style?: CSSProperties;
  'data-menu-key'?: string;
  'data-depth'?: number;
  'aria-label'?: string;
  'aria-describedby'?: string;
}
/** An entry with a page. It is a real link, so a new tab works. One that is coming soon or has no safe address goes nowhere. */
export function MenuLink({ menu, active, onStay, children, ...rest }: MenuLinkProps) {
  const { version, go, record } = useSidebar();
  const { navigate } = useNavigation();
  const createHref = useCreateHref();
  const address = menuUrl(menu);
  const kind = linkKind(address);
  // Only version 4 says "coming soon" on the entry.
  if ((version === 4 && menu.comingSoon === true) || !kind)
    return (
      <a {...rest} role="link" aria-disabled="true" tabIndex={0}>
        {children}
      </a>
    );
  const internal = kind === 'internal';
  const external = kind === 'external';
  function open(event: MouseEvent) {
    if (!internal || !navigate || !plainClick(event)) {
      record(menu);
      if (external && plainClick(event)) onStay?.();
      return;
    }
    event.preventDefault();
    if (go(menu)) onStay?.();
  }
  return (
    <a
      {...rest}
      href={internal ? createHref(address) : address}
      {...(external && { target: '_blank', rel: 'noopener noreferrer' })}
      aria-current={active ? 'page' : undefined}
      onClick={open}
    >
      {children}
    </a>
  );
}

/** Which groups are closed. A new page opens the groups around it. */
export function useClosedGroups(start?: GroupStart) {
  const { menus, path } = useSidebar();
  const [state, setState] = useState(() => ({ menus, groups: followPage(NO_GROUPS, menus, path, start) }));
  if (state.menus !== menus || state.groups.path !== path)
    setState({ menus, groups: followPage(state.groups, menus, path, start) });
  const change = (edit: (closed: Set<string>) => void) =>
    setState((current) => {
      const closed = new Set(current.groups.closed);
      edit(closed);
      return { ...current, groups: { ...current.groups, closed } };
    });
  return {
    closed: state.groups.closed,
    toggle: (key: string) => change((closed) => void (closed.delete(key) || closed.add(key))),
    open: (keys: readonly string[]) => change((closed) => keys.forEach((key) => closed.delete(key))),
  };
}

/** State that lasts until the page changes, such as an open drawer. */
export function usePerPage<T>(): [T | null, (value: T | null) => void] {
  const { url } = useSidebar();
  const [state, setState] = useState<{ url: string; value: T } | null>(null);
  const stale = !!state && state.url !== url;
  if (stale) setState(null);
  return [stale ? null : (state?.value ?? null), (value) => setState(value === null ? null : { url, value })];
}
