import type { Ref } from 'react';
import type { SdInputProps } from '../../input/index.js';
export interface SdInputColorRef {
  /** Pattern used for text validation and swatch eligibility. */
  readonly hexPattern: string;
  readonly isViewed: boolean;
  readonly isInline: boolean;
  /** Six-digit RGB value accepted by the native picker. */
  readonly pickerSafeValue: string;
  readonly swatchColor: string;
  /** Invoke synchronously from a user gesture while the editor is enabled. */
  openPicker(): void;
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
  ref?: Ref<SdInputColorRef>;
}
