import type { Ref, ReactNode, HTMLAttributes } from 'react';
import type { Size } from '@sdcorejs/utils/models';
import type {
  ISdFormConfiguration,
  SdFormControl,
  SdFormControlOptions,
  SdLabelPlacement,
} from '../../models/index.js';
export interface SdInputNumberRef {
  readonly formControl: SdFormControl<number>;
  readonly decimalSeparator: '.' | ',';
  readonly thousandsSeparator: '.' | ',';
  focus(): void;
  blur(): void;
  clear(): void;
  reValidate(): void;
  enterInlineEdit(): void;
}
export interface SdInputNumberProps
  extends
    ISdFormConfiguration,
    Omit<SdFormControlOptions<number>, 'validationError' | 'empty' | 'requiredMessage'> {
  ref?: Ref<SdInputNumberRef>;
  id?: string;
  autoId?: string | null;
  'aria-label'?: string;
  label?: string;
  labelPlacement?: SdLabelPlacement;
  floatLabel?: 'auto' | 'always';
  helperText?: string;
  placeholder?: string;
  size?: Size;
  type?: 'positive' | 'negative';
  inputmode?: HTMLAttributes<HTMLInputElement>['inputMode'] | null;
  precision?: number;
  format?: '1,234,567.89' | '1.234.567,89';
  min?: number | string | null;
  max?: number | string | null;
  clearable?: boolean;
  hideInlineError?: boolean;
  blurOnEnter?: boolean;
  hyperlink?: string | null;
  suffix?: ReactNode;
  renderView?: (value: number | null | undefined, display: string) => ReactNode;
  onModelChange?: (value: number | null) => void;
  onSdChange?: (value: number | null) => void;
  onSdFocus?: () => void;
  onSdFocusForceBlur?: () => void;
  onSdBlur?: (value: number | null) => void;
  onKeyupEnter?: (text: string) => void;
  onCleared?: () => void;
}
