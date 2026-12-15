import type { Operator, Size, ValidationPatternType } from '@sdcorejs/utils/models';
import type { ReactNode, Ref } from 'react';
import type {
  ISdFormConfiguration,
  SdFormControl,
  SdFormControlOptions,
  SdLabelPlacement,
} from '../../models/index.js';
import type { SdInputMask, SdInputMaskInputMode, SdInputMaskStatus } from './input-mask.js';

export type SdInputType = 'text' | 'number' | 'password' | 'email' | 'tel' | 'url';

/** Imperative methods available through a React 19 ref. */
export interface SdInputRef {
  readonly formControl: SdFormControl<string>;
  readonly maskStatus: SdInputMaskStatus;
  /** Focus the current editor after 100 ms. */
  focus(): void;
  blur(): void;
  clear(): void;
  reValidate(): void;
  getCurrentLength(): number;
  isMaxlengthExceeded(): boolean;
  enterInlineEdit(): void;
}

/** Controlled single-line editor. The parent owns model, including explicit clears. */
export interface SdInputProps
  extends
    ISdFormConfiguration,
    Omit<SdFormControlOptions<string>, 'validationError' | 'empty' | 'requiredMessage'> {
  /** Multiple values display a condition trigger before the editor. */
  operators?: readonly Operator[];
  operator?: Operator;
  onOperatorChange?: (operator: Operator | undefined) => void;
  ref?: Ref<SdInputRef>;
  id?: string;
  autoId?: string | null;
  'aria-label'?: string;
  label?: string;
  labelPlacement?: SdLabelPlacement;
  floatLabel?: 'auto' | 'always';
  helperText?: string;
  placeholder?: string;
  size?: Size;
  type?: SdInputType;
  inputmode?: SdInputMaskInputMode | null;
  autocomplete?: string | null;
  mask?: SdInputMask | null;
  clearable?: boolean;
  blurOnEnter?: boolean;
  hideInlineError?: boolean;
  minlength?: number;
  maxlength?: number;
  pattern?: ValidationPatternType | string | null;
  patternErrorMessage?: string | null;
  hyperlink?: string | null;
  suffix?: ReactNode;
  /** Supply the static view label, corresponding to the Angular sdLabel template. */
  renderLabel?: (label: string | undefined) => ReactNode;
  renderView?: (value: string | null | undefined, display: string) => ReactNode;
  /** First notification of a user edit. Explicit clear emits null. */
  onModelChange?: (model: string | null) => void;
  /** Fires after onModelChange and before onCleared. */
  onSdChange?: (model: string | null) => void;
  onCleared?: () => void;
  onSdFocus?: () => void;
  /** When present, immediately blur after onSdFocus, then invoke this handler. */
  onSdFocusForceBlur?: () => void;
  onSdBlur?: (model: string | null | undefined) => void;
  onKeyupEnter?: (model: string | null | undefined) => void;
}
