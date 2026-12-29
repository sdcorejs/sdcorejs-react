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
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  readonly autoId: string | undefined;
  /** The value and the state of the field, such as `invalid` and `touched`. */
  readonly formControl: SdFormControl<string>;
  readonly maskStatus: SdInputMaskStatus;
  /** Live browser focus, including the inline editor. */
  readonly isFocused: boolean;
  /** Focus the current editor after 100 ms. */
  focus(): void;
  /** Takes the focus away from the field. */
  blur(): void;
  /** Stop event propagation even when the field is already empty. */
  clear(event?: Pick<Event, 'stopPropagation'>): void;
  /** Runs the `validator` again. */
  reValidate(): void;
  getCurrentLength(): number;
  isMaxlengthExceeded(): boolean;
  /** Opens the editor of a field with `viewed="inline"`. */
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
  /** The chosen condition, such as `EQUAL`. */
  operator?: Operator;
  /** The user chose another condition. */
  onOperatorChange?: (operator: Operator | undefined) => void;
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdInputRef>;
  id?: string;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
  /** The label of the field. It also names the field for a screen reader. */
  label?: string;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  labelPlacement?: SdLabelPlacement;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  floatLabel?: 'auto' | 'always';
  /** A hint under the field. An error takes its place. */
  helperText?: string;
  /** Shown while the field is empty. It does not replace the `label`. */
  placeholder?: string;
  /** The height of the field. */
  size?: Size;
  type?: SdInputType;
  inputmode?: SdInputMaskInputMode | null;
  autocomplete?: string | null;
  mask?: SdInputMask | null;
  /** Locks the field and leaves it out of `form.value`. */
  disabled?: FieldFlag;
  /** Shows the value in the field without editing. It stays in `form.value`. */
  readonly?: FieldFlag;
  /** The field needs a value. The message shows after the field was used or the form was submitted. */
  required?: FieldFlag;
  /** Offers a button that empties the field. */
  clearable?: FieldFlag;
  blurOnEnter?: FieldFlag;
  /** Shows an icon instead of the message under the field. */
  hideInlineError?: FieldFlag;
  /** Minimum raw length after numeric conversion. Omit or pass null to remove. */
  minlength?: number | string | null;
  /** Validate the raw length without truncating the input. */
  maxlength?: number | string | null;
  pattern?: ValidationPatternType | string | null;
  patternErrorMessage?: string | null;
  /** Makes the text of a viewed value a link. */
  hyperlink?: string | null;
  /** Content before the value. A field condition stays first. */
  prefix?: ReactNode;
  /** Content after the value. */
  suffix?: ReactNode;
  /** Supply the static view label, corresponding to the Angular sdLabel template. */
  renderLabel?: (label: string | undefined) => ReactNode;
  /** Draws the value when the field is `viewed`. */
  renderView?: (value: string | null | undefined, display: string) => ReactNode;
  /** First notification of a user edit. Explicit clear emits null. */
  onModelChange?: (model: string | null) => void;
  /** Fires after onModelChange and before onCleared. */
  onSdChange?: (model: string | null) => void;
  onCleared?: () => void;
  /** The field got the focus. */
  onSdFocus?: () => void;
  /** When present, immediately blur after onSdFocus, then invoke this handler. */
  onFocusForceBlur?: () => void;
  /** The focus left the field. */
  onSdBlur?: (model: string | null | undefined) => void;
  onKeyupEnter?: (model: string | null | undefined) => void;
}

/** Internal shared attribute inputs for the text and numeric editors. */
export type InputFlags = Pick<
  SdInputProps,
  'disabled' | 'readonly' | 'required' | 'clearable' | 'blurOnEnter' | 'hideInlineError'
>;
