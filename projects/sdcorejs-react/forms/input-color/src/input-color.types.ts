import type { Ref } from 'react';
import type { SdInputProps } from '../../input/index.js';
export interface SdInputColorRef {
  /** Pattern used for text validation and swatch eligibility. */
  readonly hexPattern: string;
  /** The field shows its value as text now. */
  readonly isViewed: boolean;
  readonly isInline: boolean;
  /** Six-digit RGB value accepted by the native picker. */
  readonly pickerSafeValue: string;
  readonly swatchColor: string;
  /** Invoke synchronously from a user gesture while the editor is enabled. */
  openPicker(): void;
  /** Empties the field, as its button does. */
  clear(event?: Pick<Event, 'stopPropagation'>): void;
}
export interface SdInputColorProps extends Pick<
  SdInputProps,
  | 'label'
  | 'size'
  | 'appearance'
  | 'placeholder'
  | 'helperText'
  | 'form'
  | 'name'
  | 'autoId'
  | 'required'
  | 'disabled'
  | 'readonly'
  | 'clearable'
  | 'hideInlineError'
  | 'viewed'
  | 'model'
  | 'id'
  | 'aria-label'
  | 'onModelChange'
  | 'onSdChange'
> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdInputColorRef>;
}
