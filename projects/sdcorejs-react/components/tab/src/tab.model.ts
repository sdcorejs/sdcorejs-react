import type { CSSProperties, ReactNode, Ref } from 'react';
import type { Color } from '@sdcorejs/utils/models';
import type { FieldFlag } from '../../../forms/models/src/field-flag.js';

export type SdTabBeforeClose = () => boolean | Promise<boolean>;

/** One tab, declared as a direct child of SdTabGroup. */
export interface SdTabProps {
  label: string;
  /** Named icon or custom node in front of the label. */
  icon?: ReactNode;
  badge?: string | number | null;
  badgeColor?: Color | null;
  /** Accessible name, for example to explain what the badge counts. */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string | null;
  /** Locks it. */
  disabled?: FieldFlag;
  /** Show a close button. Delete on the focused tab does the same. The owner removes the tab. */
  closable?: FieldFlag;
  /** Return false to keep the tab. Repeated requests share one pending decision. */
  beforeClose?: SdTabBeforeClose;
  onClose?: () => void;
  /** The question before closing failed. It stays open. */
  onCloseError?: (error: unknown) => void;
  children?: ReactNode;
}
export interface SdTabClosedEvent {
  readonly index: number;
  readonly tab: SdTabProps;
}
export interface SdTabGroupRef {
  readonly selectedIndex: number;
  selectTab(index: number): void;
}
export interface SdTabGroupProps {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdTabGroupRef>;
  /** Controlled selection. Omit it to let the group keep its own, starting at the first tab. */
  selectedIndex?: number;
  onSelectedIndexChange?: (index: number) => void;
  /** Keep visited bodies mounted. By default only the selected body is mounted. */
  preserveContent?: FieldFlag;
  /** Mount every body at once, so that a form over several tabs can check all its fields. */
  eager?: FieldFlag;
  /**
   * `selectedIndex` is always right as it is. Without this, the group keeps the same tab selected when a tab before it
   * comes or goes, and reports its new place.
   */
  exactIndex?: FieldFlag;
  variant?: 'line' | 'pills' | 'segmented';
  color?: Color;
  headerPosition?: 'above' | 'below';
  headerClass?: string | null;
  headerStyle?: CSSProperties | null;
  bodyClass?: string | null;
  bodyStyle?: CSSProperties | null;
  alignTabs?: 'start' | 'center' | 'end';
  /** Let line tabs fill the row. Defaults to true. */
  stretchTabs?: FieldFlag;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string;
  /** Keep the selected tab in the query parameter tab-<autoId>, so a copied link opens it. Needs autoId. */
  syncQueryParams?: FieldFlag;
  onTabClosed?: (event: SdTabClosedEvent) => void;
  children?: ReactNode;
}
