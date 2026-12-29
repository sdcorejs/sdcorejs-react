import type { ReactNode } from 'react';
import type { MaterialIconFontSet } from '@sdcorejs/utils/models';

/** Shared read states consumed by data controls and custom renderers. */
export type SdDataStateKind = 'loading' | 'empty' | 'error' | 'forbidden' | 'success';
export type SdDataStatePresentationKind = SdDataStateKind | 'offline' | 'not-found';
export interface SdDataStateTemplateContext {
  readonly $implicit: SdDataStateKind;
  readonly state: SdDataStateKind;
  readonly retry: () => void;
  readonly action: () => void;
}
export interface SdDataStateProps {
  state?: SdDataStatePresentationKind;
  /** Empty strings intentionally hide the corresponding default. */
  title?: string | null;
  message?: string | null;
  /** The name of an icon. See SdIcon. */
  icon?: string | null;
  /** The style of the icon. */
  fontSet?: MaterialIconFontSet | 'lucide';
  iconShape?: 'square' | 'circle' | 'none' | null;
  /** Also retry once on reconnection while offline. */
  retryable?: boolean;
  retryLabel?: string | null;
  actionLabel?: string | null;
  compact?: boolean;
  fullPage?: boolean;
  onRetry?: () => void;
  onAction?: () => void;
  renderState?: (context: SdDataStateTemplateContext) => ReactNode;
  /** Success content when no custom renderer is provided. */
  children?: ReactNode;
}
