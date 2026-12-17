import type { ReactNode } from 'react';

export type SdToastType = 'success' | 'info' | 'warning' | 'error';

export interface SdNotifyOption {
  /** Milliseconds on screen. Zero keeps the message until the user closes it. */
  duration?: number;
  /** Defaults to the translated name of the type. */
  title?: string;
  actionLabel?: string;
  onAction?: () => void;
  iconShape?: 'square' | 'circle' | 'none';
}
/** One message on screen. */
export interface SdToastData extends Readonly<SdNotifyOption> {
  readonly id: string;
  readonly type: SdToastType;
  /** An array shows as a list. */
  readonly message: ReactNode;
  readonly duration: number;
}
