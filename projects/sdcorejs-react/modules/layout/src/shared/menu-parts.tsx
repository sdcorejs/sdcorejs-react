// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/components/shared), MIT.
import { useContext } from 'react';
import { SD_ICON_CONFIGURATION } from '../../../../components/icon/src/icon-config.js';
import { GlyphPin, GlyphPinFilled } from '../../../../components/icon/src/lucide.js';
import { useSdI18n } from '../../../../core/index.js';
import { SdIcon } from '../../../icon/index.js';
import { isGroup } from '../menu/menu-path.js';
import type { SdLayoutMenu } from '../menu/menu.model.js';
import { getMenuStableKey, titleOf } from '../menu/menu.utils.js';
import { useSidebar } from './sidebar.context.js';

export interface MenuIconProps {
  menu: SdLayoutMenu;
  size?: number;
  /** The page is open. A Material font has a filled form for that. */
  active?: boolean;
  /** Icon of an entry without one. An empty name draws nothing. */
  fallback?: string;
}
/** Picture or icon of an entry. The name of the entry stands beside it or on its button. */
export function MenuIcon({ menu, size = 20, active = false, fallback }: MenuIconProps) {
  const { defaultFontSet } = useContext(SD_ICON_CONFIGURATION);
  if (menu.iconUrl)
    return <img className="sd-layout-icon" src={menu.iconUrl} alt="" width={size} height={size} />;
  return (
    <SdIcon
      className="sd-layout-icon"
      name={menu.icon || (fallback ?? (isGroup(menu) ? 'folder' : 'chevron-right'))}
      fontSet={active && defaultFontSet === 'material-icons-outlined' ? 'material-icons' : undefined}
      size={size + 'px'}
    />
  );
}

/** Keep an entry in the list of pins, or let go of it. */
export function PinButton({
  menu,
  menuKey = getMenuStableKey(menu),
}: {
  menu: SdLayoutMenu;
  menuKey?: string;
}) {
  const { t } = useSdI18n();
  const { pinnedKeys, togglePinned } = useSidebar();
  const pinned = pinnedKeys.has(menuKey);
  const title = titleOf(menu);
  return (
    <button
      type="button"
      className="sd-layout-pin"
      data-pin-key={menuKey}
      aria-pressed={pinned}
      aria-label={t(pinned ? 'core.module.layout.menu.unpin' : 'core.module.layout.menu.pin', { title })}
      onClick={() => togglePinned(menu)}
    >
      {pinned ? <GlyphPinFilled /> : <GlyphPin />}
    </button>
  );
}

/** Name of an entry on a narrow rail, where the longer one has no room problem. */
export const railTitle = (menu: SdLayoutMenu) => menu.tooltipTitle || menu.title || '';
