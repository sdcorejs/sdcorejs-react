import type { ReactNode } from 'react';
import type { Color, MaterialIconFontSet } from '@sdcorejs/utils/models';

/** Visual style, independent of native form behavior. */
export type SdButtonType = 'fill' | 'light' | 'outline' | 'text';
/** Control heights default to 28, 36 and 44 pixels. */
export type SdButtonSize = 'sm' | 'md' | 'lg';
/** Native form behavior of the command. */
export type SdButtonHtmlType = 'button' | 'submit' | 'reset';
/** Shared semantic colors plus the button-specific black role. */
export type SdButtonColor = Color | 'black';

type Flag = boolean | string | null;
interface ActionProps {
  /**
   * The screen of the application it opens, as a path or a list of path segments. It is then a real link: it opens in a
   * new tab and its address can be copied. `onClick` still runs, so do not navigate there again.
   */
  link?: string | readonly unknown[] | null;
  /** Query parameters of `link`. Null and undefined values are left out. */
  queryParams?: Readonly<Record<string, unknown>> | null;
  /** Where `link` opens, such as `_blank`. */
  target?: string | null;
  /** Stable automation key. The button prefixes its key, menu items use it verbatim. */
  autoId?: string | null;
  /** Defaults to secondary on a button and inherits the panel foreground on items. */
  color?: SdButtonColor | null;
  /** Localized hint and accessible name for icon-only triggers. */
  tooltip?: string | null;
  /** Accessible name in place of the title or the tooltip. */
  'aria-label'?: string;
  /** Decorative icon name or custom node before the label. */
  prefixIcon?: ReactNode;
  /** Decorative icon name or custom node after the label. */
  suffixIcon?: ReactNode;
  /** Optional font family for string icons. Material fonts must be loaded by the application. */
  fontSet?: MaterialIconFontSet | 'lucide' | null;
  /** Native disabled state. Bare JSX flags are true. */
  disabled?: Flag;
  /** Non-interactive label content. A button can also contain action definitions. */
  children?: ReactNode;
  /** Native activation event. Only regular button callbacks are throttled. */
  onClick?: (event: MouseEvent) => void;
}

/** Props for a regular command, form button or action menu trigger. */
export interface SdButtonProps extends ActionProps {
  /** Defaults to light. */
  type?: SdButtonType | null;
  /** Defaults to md, the height of a medium editor. */
  size?: SdButtonSize | null;
  /** Defaults to button. A button that only opens a menu always uses button. No effect with `link`. */
  htmlType?: SdButtonHtmlType | null;
  /** Visible label with precedence over non-action children. */
  title?: string | null;
  /** CSS width, e.g. '12rem'. It includes the arrow of a split button. */
  width?: string | null;
  /** Fill the available width. */
  block?: Flag;
  /** Show a spinner and suppress activation without losing keyboard focus. */
  loading?: Flag;
  /**
   * Open the menu with the mouse. With `onClick` or `link` it waits 200 ms, a press runs the command, and a touch
   * device gets a separate arrow.
   */
  openOnHover?: Flag;
  /** True displays a dot. A positive integer displays a count. */
  indicator?: boolean | number | null;
  /** Indicator palette. Defaults to error. */
  indicatorColor?: Color | null;
  /** Upper display threshold. Invalid limits revert to 99. */
  indicatorMax?: number | null;
  /** Optional accessible description while the indicator is visible. */
  indicatorLabel?: string | null;
}

/** An action declared inside an SdButton. */
export interface SdButtonItemProps extends ActionProps {
  /** A boolean makes this a controlled checkbox item, without a `link`. Null or undefined declares a command. */
  checked?: boolean | null;
}

/** Group separator inside an action menu. */
export interface SdButtonItemDividerProps {
  /** Optional non-interactive heading following the divider. */
  title?: string | null;
}
