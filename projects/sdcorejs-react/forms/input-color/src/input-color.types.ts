import type { Ref } from 'react';
import type { SdInputProps } from '../../input/index.js';
export interface SdInputColorRef {
  readonly pickerSafeValue: string;
  readonly swatchColor: string;
  openPicker(): void;
  clear(event?: Event): void;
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
