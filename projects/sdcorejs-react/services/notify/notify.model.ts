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
export type SdNotifyPosition =
  'top-right' | 'top-left' | 'top-center' | 'bottom-right' | 'bottom-left' | 'bottom-center';
/** A place for the messages on the page. */
export interface SdNotifyPlace {
  /** At the bottom the newest message is nearest the edge. @defaultValue 'top-right' */
  readonly position?: SdNotifyPosition;
  /** The distance to the edges of the window, as CSS lengths. */
  readonly offset?: {
    /**
     * To the top or bottom edge. The height of the header of the application puts the messages below its buttons.
     * @defaultValue '20px'
     */
    readonly block?: string;
    /** To the left or right edge, not for the centre. On a narrow screen it is at most 20px. @defaultValue '20px' */
    readonly inline?: string;
  };
}
/** Where the messages of SdNotifyService appear. */
export interface ISdNotifyConfiguration extends SdNotifyPlace {
  /** The place on a phone, by the breakpoints of `viewport`. What it leaves out comes from the values above. */
  readonly mobile?: SdNotifyPlace;
}
/** One message on screen. */
export interface SdToastData extends Readonly<SdNotifyOption> {
  readonly id: string;
  readonly type: SdToastType;
  /** An array shows as a list. */
  readonly message: ReactNode;
  readonly duration: number;
}
