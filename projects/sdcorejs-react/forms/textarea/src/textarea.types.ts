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
  /** The value and the state of the field, such as `invalid` and `touched`. */
  readonly formControl: SdFormControl<string>;
  /** Moves the focus to the field. */
  focus(): void;
  /** Takes the focus away from the field. */
  blur(): void;
  /** Opens the editor of a field with `viewed="inline"`. */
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
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdTextareaRef>;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  id?: string;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
  /** The label of the field. It also names the field for a screen reader. */
  label?: string | null;
  /** A hint under the field. An error takes its place. */
  helperText?: string | null;
  /** Shown while the field is empty. It does not replace the `label`. */
  placeholder?: string | null;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  labelPlacement?: SdLabelPlacement;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  floatLabel?: 'auto' | 'always';
  /** The height of the field. */
  size?: Size;
  rows?: number;
  /** Locks the field and leaves it out of `form.value`. */
  disabled?: FieldFlag;
  /** Shows the value in the field without editing. It stays in `form.value`. */
  readonly?: FieldFlag;
  /** The field needs a value. The message shows after the field was used or the form was submitted. */
  required?: FieldFlag;
  autoHeight?: FieldFlag;
  /** Shows an icon instead of the message under the field. */
  hideInlineError?: FieldFlag;
  minlength?: number | string | null;
  maxlength?: number | string | null;
  pattern?: string | null;
  /** Content after the value. */
  suffix?: ReactNode;
  /** Every change by the user. Store the value here and pass it back as `model`. A write by the parent does not call it. */
  onModelChange?: (value: string) => void;
  /** After `onModelChange`, for other work such as loading data. Do not store the value here as well. */
  onSdChange?: (value: string) => void;
}
