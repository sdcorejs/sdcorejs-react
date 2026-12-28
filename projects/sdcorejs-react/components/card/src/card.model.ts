import type { ReactNode } from 'react';
import type { Color } from '@sdcorejs/utils/models';
import type { SdBadgeData } from '../../badge/index.js';
export type SdCardBehavior = 'static' | 'link' | 'select';
export type SdCardSize = 'md' | 'sm';
export interface SdCardStatData {
  label: string;
  value: number | string | null;
  format?: 'number' | 'compact' | 'percent' | 'text';
  precision?: number;
  context?: string;
  contextColor?: Color;
  delta?: { value: number; positive?: 'up' | 'down' };
  icon?: string;
}
export interface SdCardOptionData {
  title: string;
  description?: string;
  icon?: string;
  badge?: SdBadgeData;
}
export interface SdCardEntityData {
  title: string;
  subtitle?: string;
  avatar?: { text?: string; src?: string; icon?: string };
  badge?: SdBadgeData;
  meta?: readonly { label: string; value: string }[];
}
export interface SdCardFileData {
  name: string;
  type?: string;
  size?: number;
  thumbnail?: string;
}
export interface SdCardShortcutData {
  label: string;
  icon: string;
  description?: string;
}
/** Layout discriminates the data shape and the supported presentation modes. */
export type SdCardContent =
  | { layout: 'stat'; data: SdCardStatData }
  | { layout: 'option'; data: SdCardOptionData }
  | { layout: 'entity'; data: SdCardEntityData }
  | { layout: 'file'; data: SdCardFileData }
  | { layout: 'shortcut'; data: SdCardShortcutData };
export interface SdCardConfiguration {
  compactDisplay?: 'short' | 'long';
}
export interface SdCardLayout {
  readonly compact: boolean;
}
export type SdCardCompareWith<T> = (modelValue: T, cardValue: T) => boolean;

interface Shared {
  disabled?: boolean;
  autoId?: string | null;
  color?: Color | null;
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string;
  children?: ReactNode;
}
export interface SdCardGroupProps<T = unknown> extends Shared {
  /** The value. The parent owns it and passes the new one after `onModelChange`. */
  model?: T | T[] | null;
  multiple?: boolean;
  compareWith?: SdCardCompareWith<T>;
  /** Every change by the user. Store the value here and pass it back as `model`. A write by the parent does not call it. */
  onModelChange?: (value: T | T[] | null) => void;
  /** After `onModelChange`, for other work such as loading data. Do not store the value here as well. */
  onSdChange?: (value: T | T[] | null) => void;
}
export interface SdCardProps<T = unknown> extends Shared {
  /** Required for select behavior inside a group. */
  value?: NonNullable<T>;
  behavior?: SdCardBehavior;
  content?: SdCardContent;
  size?: SdCardSize;
  loading?: boolean;
  error?: boolean;
  link?: string | readonly unknown[];
  queryParams?: Readonly<Record<string, unknown>>;
  href?: string;
  target?: string;
  onClick?: (event: MouseEvent) => void;
  onRetry?: () => void;
  /** Secondary actions for files and regular-size entities. */
  actions?: ReactNode;
}
