// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/icon/src/icon.model.ts and icon.provider.ts), MIT.
// React differences: Lucide is the default set (product owner, 2026-12-21), and the configuration is a React context.
import { createContext } from 'react';
import type { LucideIcon, LucideProps } from 'lucide-react';
import type { SdIconSet } from '../../../utilities/models/index.js';
import { SD_LUCIDE_ALIASES } from './lucide-names.js';

/**
 * Tile behind a decorative icon of `SdSection`, `SdInform`, `SdDataState`, toasts and confirm dialogs. `none` keeps the
 * size of the tile and draws no background.
 */
export type SdIconShape = 'square' | 'circle' | 'none';

/** A Lucide icon from `lucide-react`. */
export type SdLucideIconRegistration = LucideIcon;

/** Icons by name, or a list of icons that carry their own name. Lucide names and the names of the imports both work. */
export type SdLucideIconRegistrations =
  readonly SdLucideIconRegistration[] | Readonly<Record<string, SdLucideIconRegistration>>;

/** Icon settings of an application or a part of it. */
export interface ISdIconConfiguration {
  /** Set used without `fontSet`. Lucide by default. The application loads a Material font. */
  readonly defaultFontSet?: SdIconSet;
  /** Tile shape used without `iconShape`. `square` by default. */
  readonly defaultShape?: SdIconShape;
  /** Names to draw differently with a Material font. */
  readonly materialAliases?: Readonly<Record<string, string>>;
  /** Names to draw differently with Lucide. */
  readonly lucideAliases?: Readonly<Record<string, string>>;
  /** Stroke of every Lucide icon. */
  readonly lucideConfig?: Pick<LucideProps, 'strokeWidth' | 'absoluteStrokeWidth'>;
  /** Lucide icons to use by name besides the built-in ones. */
  readonly lucideIcons?: SdLucideIconRegistrations;
}

/** Complete icon settings. `lucideIcons` is indexed for lookup. */
export type ISdIconResolvedConfiguration = Readonly<Required<Omit<ISdIconConfiguration, 'lucideIcons'>>> & {
  readonly lucideIcons: Readonly<Record<string, SdLucideIconRegistration>>;
};

/** Material names, and older React names, to Lucide names. */
export const SD_DEFAULT_LUCIDE_ALIASES: Readonly<Record<string, string>> = SD_LUCIDE_ALIASES;

/** Lucide names to Material names, so a Lucide name also draws with a Material font. */
export const SD_DEFAULT_MATERIAL_ALIASES: Readonly<Record<string, string>> = {
  'arrow-down': 'arrow_downward',
  'arrow-left': 'arrow_back',
  'arrow-right': 'arrow_forward',
  'arrow-up': 'arrow_upward',
  'arrow-up-down': 'swap_vert',
  'calendar-days': 'calendar_month',
  'case-sensitive': 'match_case',
  'chart-column': 'bar_chart',
  'check-check': 'done_all',
  'chevron-down': 'expand_more',
  'chevron-left': 'chevron_left',
  'chevron-right': 'chevron_right',
  'chevron-up': 'expand_less',
  'chevrons-left': 'first_page',
  'chevrons-right': 'last_page',
  'circle-alert': 'error',
  'circle-check': 'check_circle',
  'circle-minus': 'remove_circle',
  'circle-plus': 'add_circle',
  'circle-user-round': 'account_circle',
  'circle-x': 'cancel',
  'cloud-download': 'cloud_download',
  'file-down': 'file_download',
  'file-pen-line': 'edit_note',
  'file-text': 'description',
  'file-up': 'upload_file',
  'folder-open': 'folder_open',
  'gallery-horizontal': 'view_carousel',
  get_app: 'file_download',
  'grip-vertical': 'drag_indicator',
  'layout-dashboard': 'dashboard',
  'layout-grid': 'widgets',
  'list-indent-decrease': 'format_indent_decrease',
  'list-indent-increase': 'format_indent_increase',
  'list-filter': 'filter_alt',
  'lock-keyhole': 'lock',
  'log-in': 'login',
  'log-out': 'logout',
  'panel-left-close': 'menu_open',
  'party-popper': 'celebration',
  'refresh-cw': 'refresh',
  'rotate-ccw': 'restart_alt',
  'rotate-cw': 'rotate_right',
  'share-2': 'share',
  'square-pen': 'edit',
  'trash-2': 'delete',
  'triangle-alert': 'warning',
  'wifi-off': 'wifi_off',
  'zoom-in': 'zoom_in',
  ban: 'block',
  contact: 'contact_page',
  copy: 'content_copy',
  circle: 'fiber_manual_record',
  download: 'file_download',
  ellipsis: 'more_horiz',
  'ellipsis-vertical': 'more_vert',
  error_outline: 'error',
  eye: 'visibility',
  'eye-off': 'visibility_off',
  file: 'insert_drive_file',
  folder: 'folder',
  fullscreen: 'fullscreen',
  hourglass: 'hourglass_top',
  image: 'image',
  'image-off': 'image_not_supported',
  info_outline: 'info',
  landmark: 'account_balance',
  list: 'list',
  lock_outline: 'lock',
  maximize: 'fullscreen',
  megaphone: 'campaign',
  menu: 'menu',
  minimize: 'fullscreen_exit',
  minus: 'remove',
  package: 'inventory_2',
  pencil: 'edit',
  plus: 'add',
  play: 'play_arrow',
  printer: 'print',
  scan: 'fit_screen',
  'search-x': 'search_off',
  settings: 'settings',
  'save-all': 'done_all',
  store: 'storefront',
  tag: 'local_offer',
  text: 'text_fields',
  upload: 'upload_file',
  user: 'person',
  users: 'group',
  workflow: 'account_tree',
  wrench: 'build',
  x: 'close',
  'flip-horizontal-2': 'flip',
  'lock-keyhole-open': 'lock_open',
  'redo-2': 'redo',
  scaling: 'photo_size_select_large',
  'sliders-horizontal': 'tune',
  'undo-2': 'undo',
  'zoom-out': 'zoom_out',
};

export const SD_ICON_DEFAULT_CONFIG: ISdIconResolvedConfiguration = {
  defaultFontSet: 'lucide',
  defaultShape: 'square',
  materialAliases: SD_DEFAULT_MATERIAL_ALIASES,
  lucideAliases: SD_DEFAULT_LUCIDE_ALIASES,
  lucideConfig: {},
  lucideIcons: {},
};

/** One spelling for `Trash2`, `trash-2` and `trash_2`. */
export const lucideKey = (name: string) => name.replace(/[^a-z0-9]/gi, '').toLowerCase();

/** Index registered icons by name. A list uses the name each icon carries. */
export function normalizeSdLucideIcons(
  registrations?: SdLucideIconRegistrations,
): Record<string, SdLucideIconRegistration> {
  const named = Array.isArray(registrations)
    ? (registrations as readonly SdLucideIconRegistration[]).map(
        (icon) => [icon.displayName ?? '', icon] as const,
      )
    : Object.entries((registrations as Readonly<Record<string, SdLucideIconRegistration>> | undefined) ?? {});
  return Object.fromEntries(named.flatMap(([name, icon]) => (name ? [[lucideKey(name), icon]] : [])));
}

/** Fill in the settings left out. A nested configuration starts from the outer one. */
export function resolveSdIconConfig(
  config: ISdIconConfiguration = {},
  base: ISdIconResolvedConfiguration = SD_ICON_DEFAULT_CONFIG,
): ISdIconResolvedConfiguration {
  return {
    defaultFontSet: config.defaultFontSet ?? base.defaultFontSet,
    defaultShape: config.defaultShape ?? base.defaultShape,
    materialAliases: { ...base.materialAliases, ...config.materialAliases },
    lucideAliases: { ...base.lucideAliases, ...config.lucideAliases },
    lucideConfig: { ...base.lucideConfig, ...config.lucideConfig },
    lucideIcons: { ...base.lucideIcons, ...normalizeSdLucideIcons(config.lucideIcons) },
  };
}

/** Icon settings of the nearest `SdIconProvider`, or the defaults. */
export const SD_ICON_CONFIGURATION = createContext<ISdIconResolvedConfiguration>(SD_ICON_DEFAULT_CONFIG);
