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
  /** Moves the focus to the field. */
  focus(): void;
  /** Takes the focus away from the field. */
  blur(): void;
}
export interface SdInlineTextProps {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdInlineTextRef>;
  id?: string;
  name?: string;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
  'aria-describedby'?: string;
  /** Controlled value. Empty and cleared text are both the empty string. */
  value?: string;
  onValueChange?: (value: string) => void;
  /** Takes precedence over value and onValueChange. */
  control?: SdInlineTextControl;
  /** Shown while the field is empty. It does not replace the `label`. */
  placeholder?: string;
  disabled?: boolean;
  /** Shows the value in the field without editing. It stays in `form.value`. */
  readonly?: boolean;
  /** Offers a button that empties the field. */
  clearable?: boolean;
  state?: SdInlineTextState;
  chrome?: SdInlineTextChrome;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string;
  autofocus?: boolean;
  minSize?: number;
  onCleared?: () => void;
  onKeyupEnter?: () => void;
  onKeydownEscape?: () => void;
  /** The field got the focus. */
  onSdFocus?: (event: FocusEvent) => void;
  /** The focus left the field. */
  onSdBlur?: (event: FocusEvent) => void;
  onSdKeydown?: (event: KeyboardEvent) => void;
  onSdPaste?: (event: ClipboardEvent) => void;
  onSdCompositionStart?: (event: CompositionEvent) => void;
  onSdCompositionEnd?: (event: CompositionEvent) => void;
}
