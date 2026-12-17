import type { ReactNode, Ref } from 'react';
import type { FieldFlag } from '../../../forms/models/src/field-flag.js';

export type SplitterOrientation = 'horizontal' | 'vertical';
export type SplitterPanelUnit = 'px' | 'flex';

export interface SplitterPanelState {
  id: string | number;
  size: number;
  unit: SplitterPanelUnit;
  collapsed: boolean;
}
/** Layout to store or restore. A panel without panelId uses its position as the id. */
export interface SplitterLayoutState {
  v: 1;
  panels: SplitterPanelState[];
}

/** One panel, declared as a direct child of SdSplitter. */
export interface SdSplitterPanelProps {
  /** Stable id. Give one to every panel when the layout is stored or panels can change. */
  panelId?: string;
  /** Pixels, or a share of the free space for flex panels. Defaults to 1. */
  size?: number;
  unit?: SplitterPanelUnit;
  minSize?: number;
  maxSize?: number;
  collapsible?: FieldFlag;
  /** Controlled fold. Omit it to let the splitter keep it. */
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /** False locks the handles on both sides. Defaults to true. */
  resizable?: FieldFlag;
  /** Names the panel and the handle after it. */
  'aria-label'?: string;
  children?: ReactNode;
}
export interface SdSplitterRef {
  getLayout(): SplitterLayoutState;
  setLayout(layout: SplitterLayoutState): void;
  /** Return every panel to its declared size and open it. */
  resetLayout(): void;
  /** A number is a position, a string is a panelId. An unknown panel throws. */
  collapse(panel: number | string): void;
  expand(panel: number | string): void;
  toggle(panel: number | string): void;
  resizePanel(panel: number | string, size: number): void;
}
export interface SdSplitterProps {
  ref?: Ref<SdSplitterRef>;
  orientation?: SplitterOrientation;
  disabled?: FieldFlag;
  /** Keep the layout in the storage of the nearest SdServicesProvider. */
  storageKey?: string;
  /** Share of minSize below which a collapsible panel folds while dragging. Defaults to 0.5. */
  snapThreshold?: number;
  /** Pixels per arrow key. Defaults to 10. */
  keyboardStep?: number;
  autoId?: string;
  onResizeEnd?: (layout: SplitterLayoutState) => void;
  onCollapsedChange?: (event: { panelId: string | number; collapsed: boolean }) => void;
  onLayoutChange?: (layout: SplitterLayoutState) => void;
  children?: ReactNode;
}
