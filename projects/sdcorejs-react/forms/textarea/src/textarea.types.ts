import type { ReactNode, Ref } from 'react';
import type { Size } from '@sdcorejs/utils/models';
import type { FieldFlag } from '../../models/src/field-flag.js';
import type {
  ISdFormConfiguration,
  SdFormControl,
  SdFormControlOptions,
  SdLabelPlacement,
} from '../../models/index.js';

export interface SdTextareaRef {
  readonly formControl: SdFormControl<string>;
  focus(): void;
  blur(): void;
  enterInlineEdit(): void;
  getCurrentLength(): number;
  isMaxlengthExceeded(): boolean;
}
export interface SdTextareaProps
  extends
    ISdFormConfiguration,
    Omit<
      SdFormControlOptions<string>,
      'validationError' | 'empty' | 'requiredMessage' | 'disabled' | 'readonly' | 'required'
    > {
  ref?: Ref<SdTextareaRef>;
  autoId?: string | null;
  id?: string;
  'aria-label'?: string;
  label?: string | null;
  helperText?: string | null;
  placeholder?: string | null;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  labelPlacement?: SdLabelPlacement;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  floatLabel?: 'auto' | 'always';
  size?: Size;
  rows?: number;
  disabled?: FieldFlag;
  readonly?: FieldFlag;
  required?: FieldFlag;
  autoHeight?: FieldFlag;
  hideInlineError?: FieldFlag;
  minlength?: number | string | null;
  maxlength?: number | string | null;
  pattern?: string | null;
  suffix?: ReactNode;
  onModelChange?: (value: string) => void;
  onSdChange?: (value: string) => void;
}
