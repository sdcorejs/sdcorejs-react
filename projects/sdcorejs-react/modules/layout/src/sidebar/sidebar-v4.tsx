// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/components/sidebar-v4 and sidebar-mobile-v4), MIT.
import { useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import {
  GlyphMenu,
  GlyphPanelLeftClose,
  GlyphPanelLeftOpen,
  GlyphSearch,
} from '../../../../components/icon/src/lucide.js';
import { useSdI18n } from '../../../../core/index.js';
import { SdTooltip } from '../../../../directives/index.js';
import { resolveSidebarV4, type SidebarConfigurationV4 } from '../layout.configuration.js';
import { useLayoutService } from '../layout.provider.js';
import { findMenu, type MenuNode } from '../menu/menu-nodes.js';
import { resolveActiveMenuPath } from '../menu/menu-path.js';
import type { SdLayoutMenu, SdLayoutRootMenu } from '../menu/menu.model.js';
import { AccountMenu, AccountPicture } from '../shared/account-menu.js';
import { ContextSwitcher } from '../shared/context-switcher.js';
import { LayoutDrawer } from '../shared/layout-drawer.js';
import { MenuIcon, railTitle } from '../shared/menu-parts.js';
import { CloseButton, Logo } from '../shared/sidebar-parts.js';
import { MenuLink, useClosedGroups, usePerPage, useSidebar } from '../shared/sidebar.context.js';
import { useFocusLater } from '../shared/use-focus.js';
import { RailV4, ResultsV4, ShortcutsV4, TreeV4, useIconMark } from './menu-tree-v4.js';
import { SearchFieldV4, useMenuSearch, useSearchShortcut, type MenuSearch } from './search-v4.js';

const atBottom = (menu: SdLayoutMenu) => menu.placement === 'bottom';
/** The part that scrolls, and the one that stays above the account. */
const blocksOf = (menus: readonly SdLayoutMenu[]) => ({
  main: menus.filter((menu) => !atBottom(menu)),
  bottom: menus.filter(atBottom),
});

function LogoV4({ url }: { url?: string }) {
  const { appTitle } = useSidebar();
  return (
    <span className="sd-layout-v4__logo" data-image={url ? true : undefined} aria-hidden="true">
      {url ? <Logo url={url} /> : Array.from(appTitle)[0]?.toLocaleUpperCase()}
    </span>
  );
}

interface NavigationV4Props {
  list: RefObject<HTMLDivElement | null>;
  search: MenuSearch;
  groups: ReturnType<typeof useClosedGroups>;
  onChoose: (menu: SdLayoutRootMenu) => void;
  onStay?: () => void;
}
/** Pins, recent pages and the menu, or what the search found. */
function NavigationV4({ list, search, groups, onChoose, onStay }: NavigationV4Props) {
  const { t } = useSdI18n();
  const { menus, pinned, recent } = useSidebar();
  const { main, bottom } = blocksOf(menus);
  const query = search.text.trim();
  return (
    <div
      role="navigation"
      // In the drawer of a phone, the bar below the page already has the first name.
      aria-label={t(
        onStay ? 'core.module.layout.sidebar.all-menu' : 'core.module.layout.sidebar.primary-nav',
      )}
      className="sd-layout-v4__nav"
    >
      <div ref={list} className="sd-layout-v4__list">
        <div role="status" className="sd-layout-hidden">
          {query &&
            (search.results.length
              ? t('core.module.layout.sidebar.result-count', { count: search.results.length })
              : t('core.module.layout.sidebar.no-match', { query }))}
        </div>
        {query ? (
          <ResultsV4
            id={search.id}
            query={query}
            results={search.results}
            focused={search.focused}
            onChoose={onChoose}
          />
        ) : (
          <>
            {pinned.length > 0 && (
              <ShortcutSection title={t('core.module.layout.sidebar.pinned')}>
                <ShortcutsV4 menus={pinned} pins onStay={onStay} />
              </ShortcutSection>
            )}
            {recent.length > 0 && (
              <ShortcutSection title={t('core.module.layout.sidebar.recent')}>
                <ShortcutsV4 menus={recent} onStay={onStay} />
              </ShortcutSection>
            )}
            <TreeV4 menus={main} groups={groups} onStay={onStay} />
          </>
        )}
      </div>
      {!query && bottom.length > 0 && (
        <div className="sd-layout-v4__bottom">
          <TreeV4 menus={bottom} groups={groups} onStay={onStay} />
        </div>
      )}
    </div>
  );
}
function ShortcutSection({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="sd-layout-v4__shortcuts">
      <div id={id} className="sd-layout-v4__heading">
        {title}
      </div>
      {children}
    </div>
  );
}

/** Version 3 with sections, badges and a search over everything. */
export function SidebarV4({ sidebar }: { sidebar: SidebarConfigurationV4 }) {
  const { t } = useSdI18n();
  const { appTitle, menus, state, go } = useSidebar();
  const { navigation } = useLayoutService();
  const configuration = resolveSidebarV4(sidebar);
  const groups = useClosedGroups('menu');
  const host = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const focusLater = useFocusLater(host);
  const search = useMenuSearch(list);
  const [contextOpen, setContextOpen] = useState(false);
  const collapsed = state.versions[3].collapsed ?? configuration.defaultCollapsed;
  const collapse = (next: boolean) => navigation.patchVersion(3, { collapsed: next });
  function focusSearch() {
    if (collapsed) {
      collapse(false);
      focusLater('.sd-layout-v4__search input');
      return;
    }
    const input = host.current?.querySelector<HTMLInputElement>('.sd-layout-v4__search input');
    input?.focus();
    input?.select();
  }
  const shortcut = useSearchShortcut(focusSearch);
  const expandGroup = (key: string) => {
    collapse(false);
    groups.open([key]);
    focusLater(`[data-menu-key="${CSS.escape(key)}"]`);
  };
  const toggleLabel = t(
    collapsed ? 'core.module.layout.sidebar.expand' : 'core.module.layout.sidebar.collapse',
  );
  const searchLabel = t('core.module.layout.sidebar.v4-search-placeholder');
  const { main, bottom } = blocksOf(menus);
  const flyout = configuration.collapsedGroup === 'flyout';
  return (
    <div
      ref={host}
      role="complementary"
      aria-label={appTitle}
      className="sd-layout-v4 sd-layout-rail"
      data-collapsed={collapsed || undefined}
      data-shape={configuration.itemShape}
      data-density={configuration.density}
    >
      <div className="sd-layout-v4__header sd-layout-header" data-context-open={contextOpen || undefined}>
        <LogoV4 url={sidebar.logoUrl} />
        {collapsed ? (
          <ContextSwitcher appearance="rail" />
        ) : (
          <div className="sd-layout-v4__brand">
            <span className="sd-layout-v4__app">{appTitle}</span>
            <ContextSwitcher appearance="header" onOpenChange={setContextOpen} />
          </div>
        )}
        {/* One button for both forms, so it keeps the focus. */}
        <SdTooltip content={toggleLabel} position={collapsed ? 'right' : 'bottom'}>
          <button
            type="button"
            className="sd-layout-button"
            aria-expanded={!collapsed}
            aria-label={toggleLabel}
            onClick={() => collapse(!collapsed)}
          >
            {collapsed ? <GlyphPanelLeftOpen /> : <GlyphPanelLeftClose />}
          </button>
        </SdTooltip>
        {collapsed && (
          <SdTooltip content={searchLabel} position="right">
            <button
              type="button"
              className="sd-layout-button"
              aria-label={searchLabel}
              aria-keyshortcuts={shortcut.keys}
              onClick={focusSearch}
            >
              <GlyphSearch />
            </button>
          </SdTooltip>
        )}
      </div>
      {collapsed ? (
        <div
          role="navigation"
          aria-label={t('core.module.layout.sidebar.primary-nav')}
          className="sd-layout-v4__nav"
        >
          <div className="sd-layout-v4__list">
            <RailV4 menus={main} flyout={flyout} onGroup={expandGroup} />
          </div>
          {bottom.length > 0 && (
            <div className="sd-layout-v4__bottom">
              <RailV4 menus={bottom} flyout={flyout} onGroup={expandGroup} />
            </div>
          )}
        </div>
      ) : (
        <>
          <SearchFieldV4 search={search} shortcut={shortcut} onChoose={go} />
          <NavigationV4 list={list} search={search} groups={groups} onChoose={go} />
        </>
      )}
      <div className="sd-layout-v4__footer">
        <AccountMenu compact={collapsed} />
      </div>
    </div>
  );
}

export function SidebarV4Phone({ sidebar }: { sidebar: SidebarConfigurationV4 }) {
  const { t } = useSdI18n();
  const { appTitle, menus, path, end } = useSidebar();
  const configuration = resolveSidebarV4(sidebar);
  const groups = useClosedGroups('menu');
  // The part that asked for the drawer stays marked while it closes.
  const [open, setOpen] = usePerPage<'menu' | 'search'>();
  const close = () => setOpen(null);
  const active = resolveActiveMenuPath(menus, path);
  const places = configuration.bottomBar.flatMap((id) => findMenu(menus, id, active) ?? []);
  const searchLabel = t('core.module.layout.sidebar.v4-search-placeholder');
  return (
    <>
      <div className="sd-layout-topbar sd-layout-v4-topbar" role="banner">
        <button
          type="button"
          className="sd-layout-button"
          aria-haspopup="dialog"
          aria-expanded={open === 'menu'}
          aria-label={t('core.module.layout.sidebar.open-menu')}
          onClick={() => setOpen('menu')}
        >
          <GlyphMenu />
        </button>
        <span className="sd-layout-topbar__title">{appTitle}</span>
        <button
          type="button"
          className="sd-layout-button"
          aria-haspopup="dialog"
          aria-expanded={open === 'search'}
          aria-label={searchLabel}
          onClick={() => setOpen('search')}
        >
          <GlyphSearch />
        </button>
        <AccountPicture />
      </div>
      {end &&
        places.length > 0 &&
        createPortal(
          <div
            role="navigation"
            aria-label={t('core.module.layout.sidebar.primary-nav')}
            className="sd-layout-bar sd-layout-v4-bar"
          >
            {places.map(({ node, groups: around }) => (
              <Place
                key={node.key}
                node={node}
                onGroup={() => {
                  groups.open([...around, node.key]);
                  setOpen('menu');
                }}
              />
            ))}
            <button
              type="button"
              className="sd-layout-bar__item"
              aria-haspopup="dialog"
              aria-expanded={!!open}
              onClick={() => setOpen('menu')}
            >
              <span className="sd-layout-v4-bar__indicator">
                <GlyphMenu />
              </span>
              <span className="sd-layout-bar__label">{t('core.module.layout.sidebar.more')}</span>
            </button>
          </div>,
          end,
        )}
      <LayoutDrawer
        className="sd-layout-v4-drawer"
        label={appTitle}
        open={!!open}
        onClose={close}
        focused={open === 'search' ? 'input' : undefined}
      >
        <DrawerV4 sidebar={sidebar} shape={configuration.itemShape} groups={groups} onClose={close} />
      </LayoutDrawer>
    </>
  );
}

/** An entry in the bar at the bottom. A group opens the drawer at its place. */
function Place({ node, onGroup }: { node: MenuNode; onGroup: () => void }) {
  const id = useId();
  const { menu, key, group, active, contains } = node;
  const { mark, description } = useIconMark(menu);
  const soon = menu.comingSoon === true;
  const shared = {
    className: 'sd-layout-bar__item',
    'aria-describedby': description ? id : undefined,
    'data-menu-key': key,
  };
  const content = (
    <>
      <span className="sd-layout-v4-bar__indicator">
        <MenuIcon menu={menu} size={22} active={active || contains} />
        {mark}
      </span>
      <span className="sd-layout-bar__label">{railTitle(menu)}</span>
      {description && (
        <span id={id} hidden>
          {description}
        </span>
      )}
    </>
  );
  return group ? (
    <button
      {...shared}
      type="button"
      aria-current={contains || undefined}
      aria-disabled={soon || undefined}
      aria-haspopup={soon ? undefined : 'dialog'}
      onClick={soon ? undefined : onGroup}
    >
      {content}
    </button>
  ) : (
    <MenuLink {...shared} menu={menu as SdLayoutRootMenu} active={active}>
      {content}
    </MenuLink>
  );
}

interface DrawerV4Props {
  sidebar: SidebarConfigurationV4;
  shape: 'pill' | 'soft';
  groups: ReturnType<typeof useClosedGroups>;
  onClose: () => void;
}
function DrawerV4({ sidebar, shape, groups, onClose }: DrawerV4Props) {
  const { appTitle, go } = useSidebar();
  const list = useRef<HTMLDivElement>(null);
  const search = useMenuSearch(list);
  const choose = (menu: SdLayoutRootMenu) => {
    if (go(menu)) onClose();
  };
  return (
    <div className="sd-layout-v4" data-phone="" data-shape={shape}>
      <div className="sd-layout-v4__header">
        <LogoV4 url={sidebar.logoUrl} />
        <div className="sd-layout-v4__brand">
          <span className="sd-layout-v4__app">{appTitle}</span>
          <ContextSwitcher appearance="sheet" />
        </div>
        <CloseButton onClose={onClose} />
      </div>
      <SearchFieldV4 search={search} onChoose={choose} />
      <NavigationV4 list={list} search={search} groups={groups} onChoose={choose} onStay={onClose} />
      <div className="sd-layout-v4__footer">
        <AccountMenu />
      </div>
    </div>
  );
}
