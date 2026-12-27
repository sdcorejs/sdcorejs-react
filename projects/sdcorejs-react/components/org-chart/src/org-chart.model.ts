// Adapted from SDCoreJS Angular v19 at 085d4788d (components/org-chart), MIT.
import type { ReactNode } from 'react';

export interface SdOrgChartItem {
  /** Stays the same while the data changes: what the user opened and closed follows it. */
  id: string | number;
  /** Address of a picture, shown as a circle. */
  image?: string | null;
  title: string;
  description?: string | null;
  /** A CSS color for the card. A strong one gets paler, and darker in the dark theme, so the text stays readable. */
  color?: string | null;
  /** Open at first. The user's own choice wins. @defaultValue true */
  expanded?: boolean;
  children?: SdOrgChartItem[];
}

/** What a card of the application knows about its place. */
export interface SdOrgChartItemContext<T extends SdOrgChartItem = SdOrgChartItem> {
  item: T;
  /** 0 for a root. */
  depth: number;
  /** null for a root. */
  parent: T | null;
  expanded: boolean;
  hasChildren: boolean;
  isLeaf: boolean;
  /** Opens or closes the children. Does nothing for a leaf, or without `collapsible`. */
  toggle: () => void;
}

export type SdOrgChartItemTemplate<T extends SdOrgChartItem = SdOrgChartItem> = (
  context: SdOrgChartItemContext<T>,
) => ReactNode;

export interface SdOrgChartToggleEvent<T extends SdOrgChartItem = SdOrgChartItem> {
  item: T;
  expanded: boolean;
}

export interface SdOrgChartOption<T extends SdOrgChartItem = SdOrgChartItem> {
  autoId?: string | null;
  items: readonly T[];
  /** Takes the place of the content of every card. */
  itemTemplate?: SdOrgChartItemTemplate<T> | null;
  /** A button below each card that has children opens and closes them. @defaultValue true */
  collapsible?: boolean;
  onToggle?: (event: SdOrgChartToggleEvent<T>) => void;
}
