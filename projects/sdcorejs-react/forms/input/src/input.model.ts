import type { Operator, Size, ValidationPatternType } from '@sdcorejs/utils/models';
import type { ReactNode, Ref } from 'react';
import type {
  ISdFormConfiguration,
  SdFormControl,
  SdFormControlOptions,
  SdLabelPlacement,
} from '../../models/index.js';
import type { FieldFlag } from '../../models/src/field-flag.js';
import type { SdInputMask, SdInputMaskInputMode, SdInputMaskStatus } from './input-mask.js';

export type SdInputType = 'text' | 'number' | 'password' | 'email' | 'tel' | 'url';

/** Imperative methods available through a React 19 ref. */
export interface SdInputRef {
  readonly id: string;
  readonly autoId: string | undefined;
  readonly formControl: SdFormControl<string>;
  readonly maskStatus: SdInputMaskStatus;
  /** Live browser focus, including the inline editor. */
  readonly isFocused: boolean;
  /** Focus the current editor after 100 ms. */
  focus(): void;
  blur(): void;
  /** Stop event propagation even when the field is already empty. */
  clear(event?: Pick<Event, 'stopPropagation'>): void;
  reValidate(): void;
  getCurrentLength(): number;
  isMaxlengthExceeded(): boolean;
  enterInlineEdit(): void;
}

/** Controlled single-line editor. The parent owns model, including explicit clears. */
export interface SdInputProps
  extends
    ISdFormConfiguration,
    Omit<
      SdFormControlOptions<string>,
      'validationError' | 'empty' | 'requiredMessage' | 'disabled' | 'readonly' | 'required'
    > {
  /** Multiple values display a condition trigger before the editor. */
  operators?: readonly Operator[];
  operator?: Operator;
  onOperatorChange?: (operator: Operator | undefined) => void;
  ref?: Ref<SdInputRef>;
  id?: string;
  autoId?: string | null;
  'aria-label'?: string;
  label?: string;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  labelPlacement?: SdLabelPlacement;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  floatLabel?: 'auto' | 'always';
  helperText?: string;
  placeholder?: string;
  size?: Size;
  type?: SdInputType;
  inputmode?: SdInputMaskInputMode | null;
  autocomplete?: string | null;
  mask?: SdInputMask | null;
  disabled?: FieldFlag;
  readonly?: FieldFlag;
  required?: FieldFlag;
  clearable?: FieldFlag;
  blurOnEnter?: FieldFlag;
  hideInlineError?: FieldFlag;
  /** Minimum raw length after numeric conversion. Omit or pass null to remove. */
  minlength?: number | string | null;
  /** Validate the raw length without truncating the input. */
  maxlength?: number | string | null;
  pattern?: ValidationPatternType | string | null;
  patternErrorMessage?: string | null;
  hyperlink?: string | null;
  /** Content before the value. A field condition stays first. */
  prefix?: ReactNode;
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

/** Internal shared attribute inputs for the text and numeric editors. */
export type InputFlags = Pick<
  SdInputProps,
  'disabled' | 'readonly' | 'required' | 'clearable' | 'blurOnEnter' | 'hideInlineError'
>;
