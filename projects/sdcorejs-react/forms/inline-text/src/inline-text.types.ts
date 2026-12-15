import type { Ref } from 'react';
export type SdInlineTextState = 'auto' | 'pending' | 'active' | 'focus' | 'error';
export type SdInlineTextChrome = 'standalone' | 'seamless';

/** An external owner supplies a snapshot on each render and accepts changes through setValue. */
export interface SdInlineTextControl {
  readonly value: string | null | undefined;
  readonly disabled?: boolean;
  readonly readonly?: boolean;
  setValue(value: string): void;
}
export interface SdInlineTextRef {
  focus(): void;
  blur(): void;
}
export interface SdInlineTextProps {
  ref?: Ref<SdInlineTextRef>;
  id?: string;
  name?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  /** Controlled value. Empty and cleared text are both the empty string. */
  value?: string;
  onValueChange?: (value: string) => void;
  /** Takes precedence over value and onValueChange. */
  control?: SdInlineTextControl;
  placeholder?: string;
  disabled?: boolean;
  readonly?: boolean;
  clearable?: boolean;
  state?: SdInlineTextState;
  chrome?: SdInlineTextChrome;
  autoId?: string;
  autofocus?: boolean;
  minSize?: number;
  onCleared?: () => void;
  onKeyupEnter?: () => void;
  onKeydownEscape?: () => void;
  onSdFocus?: (event: FocusEvent) => void;
  onSdBlur?: (event: FocusEvent) => void;
  onSdKeydown?: (event: KeyboardEvent) => void;
  onSdPaste?: (event: ClipboardEvent) => void;
  onSdCompositionStart?: (event: CompositionEvent) => void;
  onSdCompositionEnd?: (event: CompositionEvent) => void;
}
