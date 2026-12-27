// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/components/sidebar-v3 and sidebar-mobile-v3), MIT.
import { useRef, useState } from 'react';
import { GlyphChevronLeft, GlyphChevronRight } from '../../../../components/icon/src/lucide.js';
import { useSdI18n } from '../../../../core/index.js';
import { SdTooltip } from '../../../../directives/index.js';
import { SdSearchField } from '../../../../forms/search-field/index.js';
import type { SidebarConfigurationV3 } from '../layout.configuration.js';
import { useLayoutService } from '../layout.provider.js';
import { menuNodes } from '../menu/menu-nodes.js';
import { resolveActiveMenuPath } from '../menu/menu-path.js';
import type { SdLayoutRootMenu } from '../menu/menu.model.js';
import { searchMenuLeaves } from '../menu/menu.utils.js';
import { AccountCard, AccountMenu } from '../shared/account-menu.js';
import { ContextSwitcher } from '../shared/context-switcher.js';
import { LayoutDrawer } from '../shared/layout-drawer.js';
import { MenuIcon, railTitle } from '../shared/menu-parts.js';
import { MenuTree } from '../shared/menu-tree.js';
import { CloseButton, Logo, MenuSection, TopBar } from '../shared/sidebar-parts.js';
import { MenuLink, useClosedGroups, usePerPage, useSidebar } from '../shared/sidebar.context.js';
import { useFocusLater } from '../shared/use-focus.js';

/** A wide sidebar with everything in one tree. It can shrink to a rail of icons. */
export function SidebarV3({ sidebar }: { sidebar: SidebarConfigurationV3 }) {
  const { t } = useSdI18n();
  const { appTitle, menus, pinned, recent, state } = useSidebar();
  const { navigation } = useLayoutService();
  const groups = useClosedGroups();
  const host = useRef<HTMLDivElement>(null);
  const focusLater = useFocusLater(host);
  const [query, setQuery] = useState('');
  const [contextOpen, setContextOpen] = useState(false);
  const collapsed = state.versions[3].collapsed ?? sidebar.defaultCollapsed ?? false;
  const collapse = (next: boolean) => navigation.patchVersion(3, { collapsed: next });
  const text = query.trim();
  return (
    <div
      ref={host}
      role="complementary"
      aria-label={appTitle}
      className="sd-layout-v3 sd-layout-rail"
      data-collapsed={collapsed || undefined}
    >
      <div className="sd-layout-v3__header sd-layout-header" data-context-open={contextOpen || undefined}>
        {!collapsed && (
          <>
            <Logo url={sidebar.logoUrl} />
            <div className="sd-layout-v3__brand">
              <span className="sd-layout-v3__title">{appTitle}</span>
              <ContextSwitcher appearance="header" onOpenChange={setContextOpen} />
            </div>
          </>
        )}
        <button
          type="button"
          className="sd-layout-button"
          aria-expanded={!collapsed}
          aria-label={t(
            collapsed ? 'core.module.layout.sidebar.expand' : 'core.module.layout.sidebar.collapse',
          )}
          onClick={() => collapse(!collapsed)}
        >
          {collapsed ? <GlyphChevronRight /> : <GlyphChevronLeft />}
        </button>
      </div>
      {collapsed ? (
        <>
          <ContextSwitcher appearance="rail" />
          <Rail
            onGroup={(key) => {
              collapse(false);
              groups.open([key]);
              focusLater(`.sd-layout-v3__all [data-menu-key="${CSS.escape(key)}"]`);
            }}
          />
        </>
      ) : (
        <>
          <div className="sd-layout-v3__search">
            <SdSearchField
              ariaLabel={t('core.module.layout.sidebar.search-in-menu')}
              placeholder={t('core.module.layout.sidebar.search-in-menu')}
              autoId="layout-v3-global-search"
              model={query}
              clearable
              onModelChange={setQuery}
              onCleared={() => setQuery('')}
            />
          </div>
          <div
            role="navigation"
            aria-label={t('core.module.layout.sidebar.primary-nav')}
            className="sd-layout-v3__menu"
          >
            {!text && pinned.length > 0 && (
              <MenuSection title={t('core.module.layout.sidebar.pinned')}>
                <MenuTree look="shortcuts" menus={pinned} />
              </MenuSection>
            )}
            {!text && recent.length > 0 && (
              <MenuSection title={t('core.module.layout.sidebar.recent')}>
                <MenuTree look="shortcuts" menus={recent} pins="none" />
              </MenuSection>
            )}
            <div className="sd-layout-v3__all">
              <MenuSection title={t('core.module.layout.sidebar.all-menu')}>
                <MenuTree
                  look="hierarchy"
                  menus={text ? searchMenuLeaves(menus, text) : menus}
                  groups={groups}
                  query={text}
                />
              </MenuSection>
            </div>
          </div>
        </>
      )}
      <div className="sd-layout-v3__footer">
        <AccountMenu compact={collapsed} />
      </div>
    </div>
  );
}

/** Icons of the first level. A group opens the sidebar. */
function Rail({ onGroup }: { onGroup: (key: string) => void }) {
  const { t } = useSdI18n();
  const { menus, path } = useSidebar();
  const nodes = menuNodes(menus, resolveActiveMenuPath(menus, path), () => false);
  return (
    <div
      role="navigation"
      aria-label={t('core.module.layout.sidebar.primary-nav')}
      className="sd-layout-v3__menu sd-layout-v3__icons"
    >
      {nodes.map(({ menu, key, group, active, contains }) => (
        <SdTooltip key={key} content={railTitle(menu)} position="right">
          {group ? (
            <button
              type="button"
              className="sd-layout-button"
              aria-label={railTitle(menu)}
              data-active={contains || undefined}
              onClick={() => onGroup(key)}
            >
              <MenuIcon menu={menu} />
            </button>
          ) : (
            <MenuLink
              menu={menu as SdLayoutRootMenu}
              className="sd-layout-button"
              active={active}
              aria-label={railTitle(menu)}
            >
              <MenuIcon menu={menu} active={active} />
            </MenuLink>
          )}
        </SdTooltip>
      ))}
    </div>
  );
}

export function SidebarV3Phone({ sidebar }: { sidebar: SidebarConfigurationV3 }) {
  const { appTitle } = useSidebar();
  const [open, setOpen] = usePerPage<true>();
  const close = () => setOpen(null);
  return (
    <>
      <TopBar title={appTitle} logoUrl={sidebar.logoUrl} open={!!open} onOpen={() => setOpen(true)} />
      <LayoutDrawer label={appTitle} open={!!open} onClose={close}>
        <div className="sd-layout-drawer__header">
          <div className="sd-layout-drawer__brand">
            <span className="sd-layout-drawer__title">{appTitle}</span>
            <ContextSwitcher appearance="sheet" />
          </div>
          <CloseButton onClose={close} />
        </div>
        <PhoneMenu onStay={close} />
      </LayoutDrawer>
    </>
  );
}
function PhoneMenu({ onStay }: { onStay: () => void }) {
  const { t } = useSdI18n();
  const { menus, pinned, recent } = useSidebar();
  const [query, setQuery] = useState('');
  const text = query.trim();
  return (
    <div className="sd-layout-drawer__body">
      <AccountCard />
      <div className="sd-layout-drawer__search">
        <SdSearchField
          ariaLabel={t('core.module.layout.sidebar.search-in-menu')}
          placeholder={t('core.module.layout.sidebar.search-in-menu')}
          autoId="layout-v3-mobile-global-search"
          model={query}
          clearable
          onModelChange={setQuery}
          onCleared={() => setQuery('')}
        />
      </div>
      <div
        role="navigation"
        aria-label={t('core.module.layout.sidebar.primary-nav')}
        className="sd-layout-drawer__menu"
      >
        {!text && pinned.length > 0 && (
          <MenuSection title={t('core.module.layout.sidebar.pinned')}>
            <MenuTree menus={pinned} pins="always" onStay={onStay} />
          </MenuSection>
        )}
        {!text && recent.length > 0 && (
          <MenuSection title={t('core.module.layout.sidebar.recent')}>
            <MenuTree menus={recent} pins="none" onStay={onStay} />
          </MenuSection>
        )}
        <MenuSection title={t('core.module.layout.sidebar.all-menu')}>
          <MenuTree
            menus={text ? searchMenuLeaves(menus, text) : menus}
            query={text}
            pins="always"
            onStay={onStay}
          />
        </MenuSection>
      </div>
    </div>
  );
}
