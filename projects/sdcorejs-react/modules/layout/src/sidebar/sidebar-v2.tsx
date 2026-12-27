// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/components/sidebar-v2 and sidebar-mobile-v2), MIT.
import { useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { GlyphEllipsis, GlyphLock } from '../../../../components/icon/src/lucide.js';
import { useSdI18n } from '../../../../core/index.js';
import { SdSearchField } from '../../../../forms/search-field/index.js';
import { resolvePrimaryIds, type SidebarConfigurationV2 } from '../layout.configuration.js';
import { useLayoutService } from '../layout.provider.js';
import { groupOfPage, menuNodes } from '../menu/menu-nodes.js';
import { childrenOf, resolveActiveMenuPath } from '../menu/menu-path.js';
import type { SdLayoutMenu, SdLayoutRootMenu } from '../menu/menu.model.js';
import { getMenuStableKey, searchMenuLeaves, selectPrimaryMenuGroups } from '../menu/menu.utils.js';
import { AccountCard, AccountMenu } from '../shared/account-menu.js';
import { ContextSwitcher } from '../shared/context-switcher.js';
import { LayoutDrawer } from '../shared/layout-drawer.js';
import { MenuIcon, railTitle } from '../shared/menu-parts.js';
import { MenuTree } from '../shared/menu-tree.js';
import { CloseButton, HomeLink } from '../shared/sidebar-parts.js';
import { MenuLink, usePerPage, useSidebar } from '../shared/sidebar.context.js';
import { isQuiet, useFocusLater, useFocusReturn } from '../shared/use-focus.js';

/** A rail with a name under each icon. A group shows its entries in a panel over the page. */
export function SidebarV2({ sidebar }: { sidebar: SidebarConfigurationV2 }) {
  const { t } = useSdI18n();
  const { appTitle, menus, path, state } = useSidebar();
  const { navigation } = useLayoutService();
  const host = useRef<HTMLDivElement>(null);
  const focusLater = useFocusLater(host);
  const [panel, setPanel] = usePerPage<{ key: string; locked: boolean }>();
  const hover = sidebar.interaction === 'hover-lock';
  const nodes = menuNodes(menus, resolveActiveMenuPath(menus, path), () => false);
  const own = groupOfPage(menus, path);
  // On a page outside the menu, the group that was open last.
  const marked = panel?.key ?? (own ? getMenuStableKey(own) : state.versions[2].activeGroupKey);
  const group = panel && menus.find((menu) => getMenuStableKey(menu) === panel.key);

  function close(returnFocus = false) {
    if (!panel) return;
    if (returnFocus) focusLater(`.sd-layout-v2__rail [data-menu-key="${CSS.escape(panel.key)}"]`);
    setPanel(null);
    if (panel.locked) navigation.patchVersion(2, { locked: false });
  }
  function choose(key: string, byKeyboard: boolean) {
    if (panel?.key === key && (!hover || panel.locked)) {
      close();
      return;
    }
    setPanel({ key, locked: hover });
    navigation.patchVersion(2, { activeGroupKey: key, locked: hover });
    if (byKeyboard) focusLater('.sd-layout-v2__panel input');
  }
  const preview = (key: string) => {
    if (hover && !panel?.locked && panel?.key !== key) setPanel({ key, locked: false });
  };
  const leave = () => {
    if (hover && !panel?.locked) close();
  };
  // The focus also comes back here from a panel that closes, by itself or with the keyboard.
  const focused = (event: FocusEvent<HTMLElement>, key: string) => {
    const from = event.relatedTarget;
    if (isQuiet(event.currentTarget) || (from instanceof Element && from.closest('.sd-layout-v2__panel')))
      return;
    preview(key);
  };
  function pressed(event: KeyboardEvent) {
    if (event.key !== 'Escape' || event.defaultPrevented || !panel) return;
    event.preventDefault();
    close(true);
  }
  return (
    <div ref={host} role="complementary" aria-label={appTitle} className="sd-layout-v2" onKeyDown={pressed}>
      <div className="sd-layout-v2__rail sd-layout-rail">
        <HomeLink url={sidebar.logoUrl} size={24} />
        <ContextSwitcher appearance="rail" />
        <div
          role="navigation"
          aria-label={t('core.module.layout.sidebar.menu-groups')}
          className="sd-layout-v2__groups"
        >
          {nodes.map(({ menu, key, group: isGroup, active }) => {
            const content = (
              <>
                <MenuIcon menu={menu} size={24} fallback="layout-grid" active={active} />
                <span className="sd-layout-v2__label">{railTitle(menu)}</span>
              </>
            );
            return isGroup ? (
              <button
                key={key}
                type="button"
                className="sd-layout-v2__group"
                data-menu-key={key}
                data-active={marked === key || undefined}
                aria-expanded={panel?.key === key}
                onClick={(event) => choose(key, !event.detail)}
                onMouseEnter={() => preview(key)}
                onFocus={(event) => focused(event, key)}
              >
                {content}
              </button>
            ) : (
              <MenuLink
                key={key}
                menu={menu as SdLayoutRootMenu}
                className="sd-layout-v2__group"
                active={active}
                data-menu-key={key}
              >
                {content}
              </MenuLink>
            );
          })}
        </div>
        <AccountMenu compact />
      </div>
      {group && (
        <>
          <div
            className="sd-layout-v2__backdrop"
            onClick={() => close(true)}
            onMouseEnter={leave}
            aria-hidden="true"
          />
          <Panel key={panel.key} group={group} locked={panel.locked} onLeave={leave} />
        </>
      )}
    </div>
  );
}

function Panel({ group, locked, onLeave }: { group: SdLayoutMenu; locked: boolean; onLeave: () => void }) {
  const { t } = useSdI18n();
  const host = useRef<HTMLDivElement>(null);
  const key = CSS.escape(getMenuStableKey(group));
  useFocusReturn(host, () =>
    document.querySelector<HTMLElement>(`.sd-layout-v2__rail [data-menu-key="${key}"]`),
  );
  const [query, setQuery] = useState('');
  const text = query.trim();
  const menus = childrenOf(group);
  const title = group.title || railTitle(group);
  return (
    <div ref={host} role="region" aria-label={title} className="sd-layout-v2__panel" onMouseLeave={onLeave}>
      <div className="sd-layout-v2__header">
        <span>{title}</span>
        {locked && <GlyphLock />}
      </div>
      <div className="sd-layout-v2__search">
        <SdSearchField
          ariaLabel={t('core.module.layout.sidebar.search-in-group')}
          placeholder={t('core.module.layout.sidebar.search-in-group')}
          autoId="layout-v2-context-search"
          model={query}
          clearable
          onModelChange={setQuery}
          onCleared={() => setQuery('')}
        />
      </div>
      <div role="navigation" aria-label={title} className="sd-layout-v2__menu">
        <MenuTree menus={text ? searchMenuLeaves(menus, text) : menus} query={text} />
      </div>
    </div>
  );
}

const MORE = 'more';
export function SidebarV2Phone({ sidebar }: { sidebar: SidebarConfigurationV2 }) {
  const { t } = useSdI18n();
  const { menus, path, end } = useSidebar();
  // The name of the sheet stays while it closes.
  const [key, setKey] = useState('');
  const [open, setOpen] = usePerPage<true>();
  const close = () => setOpen(null);
  const primary = selectPrimaryMenuGroups(menus, resolvePrimaryIds(sidebar));
  const others = menus.filter((menu) => !primary.includes(menu));
  const nodes = menuNodes(primary, resolveActiveMenuPath(menus, path), () => false);
  const own = groupOfPage(others, path);
  const group = primary.find((menu) => getMenuStableKey(menu) === key);
  const show = (next: string) => {
    setKey(next);
    setOpen(true);
  };
  const bar = (
    <div
      role="navigation"
      aria-label={t('core.module.layout.sidebar.primary-nav')}
      className="sd-layout-bar sd-layout-v2__bar"
    >
      {nodes.map(({ menu, key: id, group: isGroup, active, contains }) => {
        const content = (
          <>
            <MenuIcon menu={menu} size={22} fallback="layout-grid" active={active} />
            <span className="sd-layout-bar__label">{railTitle(menu)}</span>
          </>
        );
        return isGroup ? (
          <button
            key={id}
            type="button"
            className="sd-layout-bar__item"
            data-menu-key={id}
            data-active={contains || undefined}
            aria-haspopup="dialog"
            aria-expanded={!!open && key === id}
            onClick={() => show(id)}
          >
            {content}
          </button>
        ) : (
          <MenuLink
            key={id}
            menu={menu as SdLayoutRootMenu}
            className="sd-layout-bar__item"
            active={active}
            data-menu-key={id}
          >
            {content}
          </MenuLink>
        );
      })}
      {others.length > 0 && (
        <button
          type="button"
          className="sd-layout-bar__item"
          data-active={!!own || undefined}
          aria-haspopup="dialog"
          aria-expanded={!!open && key === MORE}
          onClick={() => show(MORE)}
        >
          <GlyphEllipsis />
          <span className="sd-layout-bar__label">{t('core.module.layout.sidebar.more')}</span>
        </button>
      )}
    </div>
  );
  const title = group ? group.title || railTitle(group) : t('core.module.layout.sidebar.more-menu');
  return (
    <>
      {end && createPortal(bar, end)}
      <LayoutDrawer side="bottom" className="sd-layout-v2-sheet" label={title} open={!!open} onClose={close}>
        <div className="sd-layout-drawer__header">
          <span className="sd-layout-drawer__title">{title}</span>
          <CloseButton onClose={close} />
        </div>
        <Sheet menus={group ? childrenOf(group) : others} title={title} onStay={close} />
      </LayoutDrawer>
    </>
  );
}
function Sheet({
  menus,
  title,
  onStay,
}: {
  menus: readonly SdLayoutMenu[];
  title: string;
  onStay: () => void;
}) {
  const { t } = useSdI18n();
  const [query, setQuery] = useState('');
  const text = query.trim();
  return (
    <div className="sd-layout-drawer__body">
      <ContextSwitcher appearance="sheet" />
      <AccountCard />
      <SdSearchField
        ariaLabel={t('core.module.layout.sidebar.search-in-menu')}
        placeholder={t('core.module.layout.sidebar.search-in-menu')}
        autoId="layout-v2-mobile-search"
        model={query}
        clearable
        onModelChange={setQuery}
        onCleared={() => setQuery('')}
      />
      <div role="navigation" aria-label={title}>
        <MenuTree
          menus={text ? searchMenuLeaves(menus, text) : menus}
          query={text}
          pins="always"
          onStay={onStay}
        />
      </div>
    </div>
  );
}
