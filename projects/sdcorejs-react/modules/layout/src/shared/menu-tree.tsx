// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/components/shared/menu-tree), MIT.
import type { CSSProperties } from 'react';
import { GlyphChevronDown, GlyphChevronRight } from '../../../../components/icon/src/lucide.js';
import { useSdI18n } from '../../../../core/index.js';
import { menuNodes, type MenuNode } from '../menu/menu-nodes.js';
import { resolveActiveMenuPath } from '../menu/menu-path.js';
import type { SdLayoutMenu, SdLayoutRootMenu } from '../menu/menu.model.js';
import { Highlight } from './highlight.js';
import { MenuIcon, PinButton } from './menu-parts.js';
import { MenuLink, useSidebar } from './sidebar.context.js';

export interface MenuTreeProps {
  menus: readonly SdLayoutMenu[];
  /**
   * `plain`: every row has its icon and a group is a heading. `hierarchy`: lines show what belongs to a group, and only
   * the first level has icons. `shortcuts`: a list without icons.
   */
  look?: 'plain' | 'hierarchy' | 'shortcuts';
  /** Titles of the groups around these entries. A group without an id is known by them. */
  ancestors?: readonly string[];
  /** Groups that the user can close. Without it they are all open. */
  groups?: { readonly closed: ReadonlySet<string>; readonly toggle: (key: string) => void };
  /** The text that the entries were filtered by. */
  query?: string;
  /** `hover` shows the button of a row under the pointer. */
  pins?: 'hover' | 'always' | 'none';
  /** Icon of a row without one. @defaultValue a folder or an arrow */
  fallbackIcon?: string;
  /** See `MenuLink`. */
  onStay?: () => void;
}

/** Entries of a menu, one row for each. */
export function MenuTree({
  menus,
  look = 'plain',
  ancestors,
  groups,
  query = '',
  pins = 'hover',
  fallbackIcon,
  onStay,
}: MenuTreeProps) {
  const { t } = useSdI18n();
  const { menus: all, path } = useSidebar();
  // The closest entry of the whole menu, so a list of pins marks the same one as the tree.
  const active = resolveActiveMenuPath(all, path);
  const nodes = menuNodes(menus, active, (key) => !groups?.closed.has(key), 0, ancestors);
  const text = query.trim();
  if (!nodes.length)
    return text ? (
      <div className="sd-layout-tree__empty" role="status">
        {t('core.module.layout.sidebar.no-match', { query: text })}
      </div>
    ) : null;
  return (
    <div className="sd-layout-tree" data-look={look} data-pins={pins}>
      {nodes.map((node) => (
        <Row key={node.key} {...{ node, look, groups, pins, fallbackIcon, onStay }} query={text} />
      ))}
    </div>
  );
}

function Row({
  node,
  look,
  groups,
  query,
  pins,
  fallbackIcon,
  onStay,
}: { node: MenuNode } & Required<Pick<MenuTreeProps, 'look' | 'query' | 'pins'>> &
  Pick<MenuTreeProps, 'groups' | 'fallbackIcon' | 'onStay'>) {
  const { menu, key, title, depth, group, open, active, contains } = node;
  const lines = look === 'hierarchy' ? depth : 0;
  const content = (
    <>
      {look !== 'shortcuts' && (look === 'plain' || !depth) && (
        <MenuIcon menu={menu} fallback={fallbackIcon} />
      )}
      <span className="sd-layout-tree__title">
        <Highlight text={title} query={query} />
      </span>
    </>
  );
  return (
    <div
      className="sd-layout-tree__item"
      data-depth={depth}
      data-group={group || undefined}
      style={{ '--_depth': depth } as CSSProperties}
    >
      {Array.from({ length: lines }, (_, line) => (
        <span
          key={line}
          className="sd-layout-tree__line"
          style={{ '--_line': line } as CSSProperties}
          aria-hidden="true"
        />
      ))}
      {!group ? (
        <>
          <MenuLink
            menu={menu as SdLayoutRootMenu}
            className="sd-layout-tree__row"
            active={active}
            onStay={onStay}
            data-menu-key={key}
          >
            {content}
          </MenuLink>
          {pins !== 'none' && <PinButton menu={menu} menuKey={key} />}
        </>
      ) : groups ? (
        <button
          type="button"
          className="sd-layout-tree__row"
          data-menu-key={key}
          data-contains={contains || undefined}
          aria-expanded={open}
          onClick={() => groups.toggle(key)}
        >
          {content}
          {open ? <GlyphChevronDown /> : <GlyphChevronRight />}
        </button>
      ) : (
        <div className="sd-layout-tree__row" data-contains={contains || undefined}>
          {content}
        </div>
      )}
    </div>
  );
}
