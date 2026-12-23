// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/components/sidebar-v4/menu-tree), MIT.
import { useId, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { GlyphChevronDown, GlyphChevronUp } from '../../../../components/icon/src/lucide.js';
import { PopupPanel, type PopupPlacement } from '../../../../components/popup/src/popup-panel.js';
import { useSdI18n } from '../../../../core/index.js';
import { SdTooltip } from '../../../../directives/index.js';
import { menuNodes, parentPaths, type MenuNode, type MenuSearchResult } from '../menu/menu-nodes.js';
import { childrenOf, resolveActiveMenuPath } from '../menu/menu-path.js';
import type { SdLayoutMenu, SdLayoutRootMenu } from '../menu/menu.model.js';
import {
  getMenuStableKey,
  groupMenusBySection,
  resolveMenuTrailing,
  titleOf,
  type SdLayoutMenuTrailing,
} from '../menu/menu.utils.js';
import { Highlight } from '../shared/highlight.js';
import { MenuIcon, PinButton, railTitle } from '../shared/menu-parts.js';
import { MenuLink, usePerPage, useSidebar, type useClosedGroups } from '../shared/sidebar.context.js';
import { useFocusReturn } from '../shared/use-focus.js';

const isSoon = (menu: SdLayoutMenu) => menu.comingSoon === true;

/** What stands after a name: "soon", a number, a badge or a state. */
function Trailing({ menu }: { menu: SdLayoutMenu }) {
  const { t } = useSdI18n();
  const trailing = resolveMenuTrailing(menu);
  switch (trailing?.kind) {
    case 'soon':
      return <span className="sd-layout-v4__soon">{t('core.module.layout.sidebar.coming-soon')}</span>;
    case 'count':
      return <span className="sd-layout-v4__count">{trailing.value}</span>;
    case 'badge':
      return (
        <span
          className="sd-layout-v4__badge"
          data-color={trailing.color}
          data-look={trailing.type}
          role="img"
          aria-label={t('core.module.layout.sidebar.badge-pending', { count: trailing.value })}
        >
          {trailing.value}
        </span>
      );
    case 'status':
      return (
        <span className="sd-layout-v4__status" data-tone={trailing.tone}>
          <span
            className="sd-layout-v4__status-dot"
            data-live={trailing.live || undefined}
            aria-hidden="true"
          />
          {trailing.label}
        </span>
      );
    default:
      return null;
  }
}

/** On an icon there is room for a badge or a dot only. Screen readers hear the rest after the name. */
export function useIconMark(menu: SdLayoutMenu): { mark: ReactNode; description: string } {
  const { t } = useSdI18n();
  const trailing: SdLayoutMenuTrailing | null = resolveMenuTrailing(menu);
  if (trailing?.kind === 'badge')
    return {
      mark: (
        <span
          className="sd-layout-v4__badge sd-layout-v4__badge--icon"
          data-color={trailing.color}
          data-look={trailing.type}
          aria-hidden="true"
        >
          {trailing.value}
        </span>
      ),
      description: t('core.module.layout.sidebar.badge-pending', { count: trailing.value }),
    };
  if (trailing?.kind === 'status' && trailing.live)
    return {
      mark: <span className="sd-layout-v4__live" data-tone={trailing.tone} aria-hidden="true" />,
      description: trailing.label,
    };
  return { mark: null, description: '' };
}

export interface TreeV4Props {
  menus: readonly SdLayoutMenu[];
  groups: ReturnType<typeof useClosedGroups>;
  onStay?: () => void;
}
/** The menu with its sections. Lines show what belongs to a group. */
export function TreeV4({ menus, groups, onStay }: TreeV4Props) {
  const id = useId();
  const { menus: all, path } = useSidebar();
  const active = resolveActiveMenuPath(all, path);
  return groupMenusBySection(menus).map(({ section, menus: entries }, index) => (
    <div
      key={section ?? index}
      className="sd-layout-v4__section"
      role={section ? 'group' : undefined}
      aria-labelledby={section ? id + index : undefined}
    >
      {section && (
        <div id={id + index} className="sd-layout-v4__heading">
          {section}
        </div>
      )}
      {menuNodes(entries, active, (key, menu) => !isSoon(menu) && !groups.closed.has(key)).map((node) => (
        <Row key={node.key} node={node} onToggle={() => groups.toggle(node.key)} onStay={onStay} />
      ))}
    </div>
  ));
}

function Row({ node, onToggle, onStay }: { node: MenuNode; onToggle: () => void; onStay?: () => void }) {
  const { menu, key, title, depth, group, open, active, contains } = node;
  const soon = isSoon(menu);
  const content = (
    <>
      {!depth && <MenuIcon menu={menu} active={active} />}
      <span className="sd-layout-v4__title">{title}</span>
      <Trailing menu={menu} />
    </>
  );
  return (
    <div className="sd-layout-v4__item" data-depth={depth} style={{ '--_depth': depth } as CSSProperties}>
      {Array.from({ length: depth }, (_, line) => (
        <span
          key={line}
          className="sd-layout-v4__line"
          style={{ '--_line': line } as CSSProperties}
          aria-hidden="true"
        />
      ))}
      {group ? (
        <button
          type="button"
          className="sd-layout-v4__row"
          data-menu-key={key}
          data-contains={contains || undefined}
          aria-expanded={soon ? undefined : open}
          aria-disabled={soon || undefined}
          onClick={soon ? undefined : onToggle}
        >
          {content}
          {contains && !open && <span className="sd-layout-v4__dot" aria-hidden="true" />}
          {!soon && (open ? <GlyphChevronUp /> : <GlyphChevronDown />)}
        </button>
      ) : (
        <>
          <MenuLink
            menu={menu as SdLayoutRootMenu}
            className="sd-layout-v4__row"
            active={active}
            onStay={onStay}
            data-menu-key={key}
          >
            {content}
          </MenuLink>
          {!soon && <PinButton menu={menu} menuKey={key} />}
        </>
      )}
    </div>
  );
}

export interface ShortcutsV4Props {
  menus: readonly SdLayoutRootMenu[];
  pins?: boolean;
  onStay?: () => void;
}
/** Pins or recent pages, each with the groups it comes from. */
export function ShortcutsV4({ menus, pins = false, onStay }: ShortcutsV4Props) {
  const { menus: all, path } = useSidebar();
  const active = resolveActiveMenuPath(all, path);
  const paths = parentPaths(all);
  return menus.map((menu) => {
    const key = getMenuStableKey(menu);
    const parents = paths.get(key);
    return (
      <div key={key} className="sd-layout-v4__item" data-shortcut="">
        <MenuLink
          menu={menu}
          className="sd-layout-v4__row"
          active={menu.path === active}
          onStay={onStay}
          data-menu-key={key}
        >
          <span className="sd-layout-v4__title">
            {titleOf(menu)}
            {parents && <span className="sd-layout-v4__parents"> · {parents}</span>}
          </span>
          {isSoon(menu) && <Trailing menu={menu} />}
        </MenuLink>
        {pins && <PinButton menu={menu} menuKey={key} />}
      </div>
    );
  });
}

export interface ResultsV4Props {
  id: string;
  query: string;
  results: readonly MenuSearchResult[];
  /** Place of the result that Enter opens. */
  focused: number;
  onChoose: (menu: SdLayoutRootMenu) => void;
}
/** What the search found. The focus stays in the field, which tells the screen reader about the marked result. */
export function ResultsV4({ id, query, results, focused, onChoose }: ResultsV4Props) {
  const { t } = useSdI18n();
  return (
    <>
      <div id={id + '-count'} className="sd-layout-v4__heading">
        {t('core.module.layout.sidebar.result-count', { count: results.length })}
      </div>
      {results.length ? (
        <div id={id} role="listbox" aria-labelledby={id + '-count'} className="sd-layout-v4__results">
          {results.map(({ key, menu, path }, index) => (
            <div
              key={key}
              id={id + '-' + index}
              role="option"
              aria-selected={index === focused}
              className="sd-layout-v4__result"
              data-menu-key={key}
              // The field keeps the focus.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onChoose(menu)}
            >
              <span className="sd-layout-v4__result-title">
                <Highlight text={titleOf(menu)} query={query} />
              </span>
              {path && <span className="sd-layout-v4__result-path">{path}</span>}
            </div>
          ))}
        </div>
      ) : (
        <div className="sd-layout-v4__empty">{t('core.module.layout.sidebar.no-match', { query })}</div>
      )}
      <div className="sd-layout-v4__hint">{t('core.module.layout.sidebar.search-hint')}</div>
    </>
  );
}

export interface RailV4Props {
  menus: readonly SdLayoutMenu[];
  /** Show the entries of a group beside its icon. Otherwise a group opens the sidebar. */
  flyout: boolean;
  onGroup: (key: string) => void;
}
/** Icons of the first level, for the narrow sidebar. */
export function RailV4({ menus, flyout, onGroup }: RailV4Props) {
  const { menus: all, path } = useSidebar();
  const active = resolveActiveMenuPath(all, path);
  return (
    <div className="sd-layout-v4__rail">
      {groupMenusBySection(menus).map(({ section, menus: entries }, index) => (
        <div key={section ?? index} className="sd-layout-v4__rail-section">
          {menuNodes(entries, active, () => false).map((node) => (
            <RailItem key={node.key} {...{ node, active, flyout }} onGroup={() => onGroup(node.key)} />
          ))}
        </div>
      ))}
    </div>
  );
}

const beside: PopupPlacement = { side: 'right', gap: 10, shift: -6 };
interface RailItemProps {
  node: MenuNode;
  active: string | null;
  flyout: boolean;
  onGroup: () => void;
}
function RailItem({ node, active, flyout, onGroup }: RailItemProps) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = usePerPage<true>();
  const { menu, key, group } = node;
  const { mark, description } = useIconMark(menu);
  const title = railTitle(menu);
  const soon = isSoon(menu);
  const shared = {
    className: 'sd-layout-v4__icon',
    'aria-label': title,
    'aria-describedby': description ? id + '-mark' : undefined,
    'data-menu-key': key,
  };
  const content = (
    <>
      <MenuIcon menu={menu} active={node.active} />
      {mark}
    </>
  );
  const close = (returnFocus = false) => {
    if (returnFocus) button.current?.focus();
    setOpen(null);
  };
  return (
    <div className="sd-layout-v4__cell">
      <SdTooltip content={open ? undefined : title} position="right">
        {group ? (
          <button
            ref={button}
            {...shared}
            type="button"
            data-active={node.contains || undefined}
            aria-disabled={soon || undefined}
            aria-haspopup={flyout && !soon ? 'dialog' : undefined}
            aria-expanded={flyout && !soon ? !!open : undefined}
            aria-controls={open ? id : undefined}
            onClick={() => {
              if (soon) return;
              if (flyout) setOpen(open ? null : true);
              else onGroup();
            }}
          >
            {content}
          </button>
        ) : (
          <MenuLink {...shared} menu={menu as SdLayoutRootMenu} active={node.active}>
            {content}
          </MenuLink>
        )}
      </SdTooltip>
      {description && (
        <span id={id + '-mark'} hidden>
          {description}
        </span>
      )}
      {open && (
        <PopupPanel
          id={id}
          className="sd-layout-v4__flyout"
          label={title}
          anchor=".sd-layout-v4__icon"
          placement={beside}
          close={close}
        >
          <Flyout menu={menu} title={title} active={active} trigger={button} onClose={close} />
        </PopupPanel>
      )}
    </div>
  );
}

function Flyout({
  menu,
  title,
  active,
  trigger,
  onClose,
}: {
  menu: SdLayoutMenu;
  title: string;
  active: string | null;
  trigger: RefObject<HTMLElement | null>;
  onClose: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  useFocusReturn(host, () => trigger.current);
  return (
    <div ref={host}>
      <div className="sd-layout-v4__flyout-title">{title}</div>
      {menuNodes(childrenOf(menu), active).map((node) => {
        const style = { '--_depth': node.depth } as CSSProperties;
        const content = (
          <>
            <span className="sd-layout-v4__title">{node.title}</span>
            <Trailing menu={node.menu} />
          </>
        );
        return node.group ? (
          <div
            key={node.key}
            className="sd-layout-v4__flyout-heading"
            data-soon={isSoon(node.menu) || undefined}
            style={style}
          >
            {content}
          </div>
        ) : (
          <MenuLink
            key={node.key}
            menu={node.menu as SdLayoutRootMenu}
            className="sd-layout-v4__row"
            active={node.active}
            onStay={onClose}
            style={style}
            data-menu-key={node.key}
          >
            {content}
          </MenuLink>
        );
      })}
    </div>
  );
}
