// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/components/sidebar-v1 and sidebar-mobile-v1), MIT.
import { useEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent } from 'react';
import {
  GlyphChevronDown,
  GlyphChevronLeft,
  GlyphChevronRight,
  GlyphChevronUp,
  GlyphPin,
} from '../../../../components/icon/src/lucide.js';
import { useSdI18n } from '../../../../core/index.js';
import { SdTooltip } from '../../../../directives/index.js';
import { SdSearchField } from '../../../../forms/search-field/index.js';
import type { SidebarConfigurationV1 } from '../layout.configuration.js';
import { useLayoutService } from '../layout.provider.js';
import { countMenus, filterMenuTree, groupOfPage, menuNodes, type MenuNode } from '../menu/menu-nodes.js';
import { childrenOf, containsMenuPath, isGroup, resolveActiveMenuPath } from '../menu/menu-path.js';
import type { SdLayoutMenu, SdLayoutRootMenu } from '../menu/menu.model.js';
import { getMenuStableKey } from '../menu/menu.utils.js';
import { AccountCard, AccountMenu } from '../shared/account-menu.js';
import { ContextSwitcher } from '../shared/context-switcher.js';
import { LayoutDrawer } from '../shared/layout-drawer.js';
import { MenuIcon, railTitle } from '../shared/menu-parts.js';
import { MenuTree } from '../shared/menu-tree.js';
import { CloseButton, HomeLink, Logo, TopBar } from '../shared/sidebar-parts.js';
import { MenuLink, useClosedGroups, usePerPage, useSidebar } from '../shared/sidebar.context.js';
import { useFocusReturn } from '../shared/use-focus.js';

/** The list of pins among the modules. Angular stores the same name. */
const PINS = 'pinned-menu-group';
/** A search field appears for a module with more entries than this. */
const SEARCH_OVER = 10;

/** `filterLayoutMenus` gives every entry an id. */
const idOf = (menu: SdLayoutMenu | undefined) => menu?.id ?? '';

/** The module in the panel. A new page changes it to the module of that page. */
function useModule(pins: boolean): [string, (key: string) => void] {
  const { menus, path, pinned, state } = useSidebar();
  const { navigation } = useLayoutService();
  function moduleOf(before: string | null): string {
    const active = resolveActiveMenuPath(menus, path);
    const isPinned = pins && !!active && pinned.some((menu) => containsMenuPath(menu, active));
    // Someone who works from the pins stays there.
    if (isPinned && (before === null || before === PINS)) return PINS;
    const own = idOf(groupOfPage(menus, path));
    if (own) return own;
    const last = before || state.lastGroup;
    // Nobody chose a module yet, or the pins are gone since then.
    return last && (last !== PINS || pins) ? last : pins && pinned.length ? PINS : idOf(menus[0]);
  }
  const [seen, setSeen] = useState(() => ({ menus, path, key: moduleOf(null) }));
  let { key } = seen;
  if (seen.menus !== menus || seen.path !== path) {
    // The menu can arrive after the page.
    key = moduleOf(seen.menus.length ? seen.key : null);
    setSeen({ menus, path, key });
  }
  useEffect(() => {
    if (key) navigation.setLastGroup(key);
  }, [navigation, key]);
  return [key, (next) => setSeen({ menus, path, key: next })];
}

const accent = ({ brandColor, brandLightColor }: SidebarConfigurationV1) =>
  ({
    ...(brandColor && { '--sd-layout-accent': brandColor }),
    ...(brandLightColor && { '--sd-layout-accent-light': brandLightColor }),
  }) as CSSProperties;

/** A rail of modules with a panel for the entries of one. The panel stays open, or opens over the page when needed. */
export function SidebarV1({ sidebar }: { sidebar: SidebarConfigurationV1 }) {
  const { t } = useSdI18n();
  const { appTitle, menus, path, pinned, state } = useSidebar();
  const { navigation } = useLayoutService();
  const pins = !!sidebar.pin?.enabled;
  const [key, choose] = useModule(pins);
  const groups = useClosedGroups('closed');
  const [open, setOpen] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);
  const popup = useRef(false);
  const inside = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const { locked } = state;
  const shown = locked || open;
  const listed = pins && pinned.length > 0;
  const module = key === PINS && listed ? undefined : menus.find((menu) => idOf(menu) === key);
  const entries = key === PINS && listed ? pinned : module ? childrenOf(module) : [];
  const title = key === PINS && listed ? t('core.module.layout.sidebar.pinned') : module && railTitle(module);

  // A menu that opens over the page keeps the panel, also while the pointer is on the page.
  const leave = (delay = 0) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (!popup.current && !inside.current) setOpen(false);
    }, delay);
  };
  const popupChanged = (next: boolean) => {
    popup.current = next;
    if (!next) leave(500);
  };
  const show = (next: string) => {
    choose(next);
    setOpen(true);
  };
  function blurred(event: FocusEvent<HTMLElement>) {
    if (!event.currentTarget.contains(event.relatedTarget)) leave();
  }
  function pressed(event: KeyboardEvent) {
    if (event.key !== 'Escape' || event.defaultPrevented || locked || !open) return;
    event.preventDefault();
    setOpen(false);
  }
  const nodes = menuNodes(menus, resolveActiveMenuPath(menus, path), () => false);
  return (
    <div
      role="complementary"
      aria-label={appTitle}
      className="sd-layout-v1"
      style={accent(sidebar)}
      data-locked={locked || undefined}
      data-open={shown || undefined}
      onMouseEnter={() => {
        inside.current = true;
      }}
      onMouseLeave={() => {
        inside.current = false;
        leave();
      }}
      onBlur={blurred}
      onKeyDown={pressed}
    >
      <div className="sd-layout-v1__frame">
        <div className="sd-layout-v1__rail sd-layout-rail">
          <HomeLink url={sidebar.logoUrl} size={30} />
          {!shown && <ContextSwitcher appearance="rail" onOpenChange={popupChanged} />}
          <div
            role="navigation"
            aria-label={t('core.module.layout.sidebar.menu-groups')}
            className="sd-layout-v1__modules"
          >
            {listed && (
              <SdTooltip content={t('core.module.layout.sidebar.pinned')} position="right">
                <button
                  type="button"
                  className="sd-layout-v1__module"
                  data-active={key === PINS || undefined}
                  aria-label={t('core.module.layout.sidebar.pinned')}
                  aria-pressed={key === PINS}
                  onClick={() => show(PINS)}
                >
                  <GlyphPin />
                </button>
              </SdTooltip>
            )}
            {nodes.map((node) => (
              <Module
                key={node.key}
                node={node}
                chosen={idOf(node.menu) === key}
                onChoose={() => show(idOf(node.menu))}
              />
            ))}
          </div>
          <div className="sd-layout-v1__footer">
            <AccountMenu compact onOpenChange={popupChanged} />
            <button
              type="button"
              className="sd-layout-v1__toggle"
              aria-expanded={shown}
              aria-label={t('core.module.layout.sidebar.toggle')}
              onClick={() => {
                navigation.setLocked(!shown);
                setOpen(false);
              }}
            >
              {shown ? <GlyphChevronLeft /> : <GlyphChevronRight />}
            </button>
          </div>
        </div>
        {shown && (
          <div className="sd-layout-v1__panel">
            <div
              className="sd-layout-v1__header sd-layout-header"
              data-context-open={contextOpen || undefined}
            >
              <span className="sd-layout-v1__title">{title || appTitle}</span>
              <ContextSwitcher
                appearance="header"
                onOpenChange={(next) => {
                  setContextOpen(next);
                  popupChanged(next);
                }}
              />
            </div>
            <Entries
              key={key}
              menus={entries}
              ancestors={module && [module.title ?? key]}
              groups={groups}
              pins={pins}
              title={title || appTitle}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function Module({ node, chosen, onChoose }: { node: MenuNode; chosen: boolean; onChoose: () => void }) {
  const { menu, group, active } = node;
  const icon = <MenuIcon menu={menu} size={22} fallback="layout-grid" active={active} />;
  return (
    <SdTooltip content={railTitle(menu)} position="right">
      {group ? (
        <button
          type="button"
          className="sd-layout-v1__module"
          data-active={chosen || undefined}
          data-menu-key={node.key}
          aria-label={railTitle(menu)}
          aria-pressed={chosen}
          onClick={onChoose}
        >
          {icon}
        </button>
      ) : (
        <MenuLink
          menu={menu as SdLayoutRootMenu}
          className="sd-layout-v1__module"
          active={active}
          data-menu-key={node.key}
          aria-label={railTitle(menu)}
        >
          {icon}
        </MenuLink>
      )}
    </SdTooltip>
  );
}

const ALL_OPEN = { closed: new Set<string>(), toggle: () => {} };
interface EntriesProps {
  menus: readonly SdLayoutMenu[];
  ancestors?: readonly string[];
  groups: ReturnType<typeof useClosedGroups>;
  pins: boolean;
  title: string;
}
function Entries({ menus, ancestors, groups, pins, title }: EntriesProps) {
  const { t } = useSdI18n();
  const host = useRef<HTMLDivElement>(null);
  useFocusReturn(host, () => document.querySelector<HTMLElement>('.sd-layout-v1__module[data-active]'));
  const [query, setQuery] = useState('');
  const searchable = countMenus(menus) > SEARCH_OVER;
  const text = searchable ? query.trim() : '';
  const found = filterMenuTree(menus, text);
  return (
    <>
      {searchable && (
        <div className="sd-layout-v1__search">
          <SdSearchField
            ariaLabel={t('core.module.layout.sidebar.search')}
            placeholder={t('core.module.layout.sidebar.search')}
            autoId="layout-v1-menu-search"
            model={query}
            clearable
            clearLabel={t('core.module.layout.sidebar.clear-search')}
            onModelChange={setQuery}
            onCleared={() => setQuery('')}
          />
        </div>
      )}
      <div ref={host} role="navigation" aria-label={title} className="sd-layout-v1__menu">
        <MenuTree
          look="hierarchy"
          fallbackIcon=""
          menus={found}
          ancestors={ancestors}
          groups={found === menus ? groups : ALL_OPEN}
          query={text}
          pins={pins ? 'hover' : 'none'}
        />
      </div>
    </>
  );
}

export function SidebarV1Phone({ sidebar }: { sidebar: SidebarConfigurationV1 }) {
  const { t } = useSdI18n();
  const { appTitle, menus, path } = useSidebar();
  const [open, setOpen] = usePerPage<true>();
  const close = () => setOpen(null);
  const own = groupOfPage(menus, path);
  const title = (own && railTitle(own)) || appTitle;
  return (
    <>
      <TopBar title={title} logoUrl={sidebar.logoUrl} open={!!open} onOpen={() => setOpen(true)} />
      <LayoutDrawer side="full" label={title} open={!!open} onClose={close}>
        <div className="sd-layout-v1-phone" style={accent(sidebar)}>
          <div className="sd-layout-v1-phone__header">
            {sidebar.logoUrl && <Logo url={sidebar.logoUrl} size={32} />}
            <span className="sd-layout-v1-phone__title">{title}</span>
            <CloseButton onClose={close} />
          </div>
          <ContextSwitcher appearance="sheet" />
          <div className="sd-layout-v1-phone__card sd-layout-v1-phone__account">
            <AccountCard />
          </div>
          <div
            role="navigation"
            aria-label={t('core.module.layout.sidebar.primary-nav')}
            className="sd-layout-v1-phone__menu"
          >
            <Cards onStay={close} />
          </div>
        </div>
      </LayoutDrawer>
    </>
  );
}
/** One card for each module. Every level below it opens in the card. */
function Cards({ onStay }: { onStay: () => void }) {
  const { menus, path } = useSidebar();
  const groups = useClosedGroups('closed');
  const active = resolveActiveMenuPath(menus, path);
  return menus.map((module) => {
    const nodes = menuNodes([module], active, (key) => !groups.closed.has(key));
    return (
      <div key={getMenuStableKey(module)} className="sd-layout-v1-phone__card">
        {nodes.map(({ menu, key, title, depth, group, open, active: current }) => {
          const content = (
            <>
              <MenuIcon
                menu={menu}
                size={depth ? 20 : 24}
                fallback={isGroup(menu) ? (depth ? 'folder' : 'layout-grid') : 'file'}
                active={current}
              />
              <span className="sd-layout-v1-phone__name">{title}</span>
            </>
          );
          const row = {
            className: 'sd-layout-v1-phone__row',
            'data-depth': depth,
            'data-menu-key': key,
            style: { '--_depth': depth } as CSSProperties,
          };
          return group ? (
            <button key={key} {...row} type="button" aria-expanded={open} onClick={() => groups.toggle(key)}>
              {content}
              {open ? <GlyphChevronUp /> : <GlyphChevronDown />}
            </button>
          ) : (
            <MenuLink key={key} {...row} menu={menu as SdLayoutRootMenu} active={current} onStay={onStay}>
              {content}
              <GlyphChevronRight />
            </MenuLink>
          );
        })}
      </div>
    );
  });
}
