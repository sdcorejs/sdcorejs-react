// Adapted from SDCoreJS Angular v19 at 085d4788d (components/tab-router/src/models), MIT.
import type { Color } from '@sdcorejs/utils/models';

/** What a tab shows. */
export interface SdTabInfo {
  readonly name: string;
  readonly icon?: string;
  /** Without it the name is the tooltip, and only when it is cut. */
  readonly tooltip?: string;
  /** Color of the icon. @defaultValue 'primary' */
  readonly color?: Color;
  /** The page has unsaved changes: a dot on the tab, and in the title of the browser. */
  readonly dirty?: boolean;
}

/** An open tab. */
export interface SdTabRouterTab {
  /** Hash of the path, and the `id` of the page. The same path with another query is the same tab. */
  readonly key: string;
  /** The path, without query and fragment. */
  readonly url: string;
  /** The last query string of the page. It starts with a question mark, or is empty. */
  readonly search: string;
  readonly isActive: boolean;
  readonly info: SdTabInfo;
}

/** State of a navigation, for example `location.state` of the router. The tabs ignore everything else in it. */
export interface SdTabNavigationState {
  /** The page takes the place of the open tab. */
  readonly replaceTab?: boolean;
  /** Start the page of this path again when its tab is open. Its unsaved changes are lost without a question. */
  readonly forceReload?: boolean;
  /** The user chose a tab. The tabs set this themselves. */
  readonly switchTab?: boolean;
}

export interface SdTabNavigateOptions {
  /** Do not add a step to the history. */
  readonly replace?: boolean;
  readonly state?: unknown;
}
